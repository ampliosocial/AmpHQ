'use server';

import { createClient } from '@/lib/supabase/server';
import { LeadSet } from '@/types/crm';
import { SupabaseClient } from '@supabase/supabase-js';
import { getOrCreateProfile } from '@/lib/profiles';
import { extractLeadSetMetadata, injectLeadSetMetadata } from '@/lib/metadataSerializer';
import { newlyAdded, notifySetAccessGranted } from '@/lib/teamNotifications';

/**
 * Touch lead_sets updated_at timestamp whenever leads are added, deleted, or updated in that set
 */
export async function touchLeadSetUpdated(supabase: SupabaseClient, agencyId: string, setId?: string | null): Promise<string | null> {
  if (!setId) return null;
  try {
    const nowIso = new Date().toISOString();
    await supabase
      .from('lead_sets')
      .update({ updated_at: nowIso })
      .eq('id', setId)
      .eq('agency_id', agencyId);
    return nowIso;
  } catch (err) {
    console.warn('Could not touch lead_sets updated_at:', err);
    return null;
  }
}

/**
 * Fetch all Lead Sets for the agency
 */
export async function getLeadSetsAction(pipelineType: 'lead' | 'yt_sorting' | 'client_lead' = 'lead'): Promise<LeadSet[]> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return [];
  }

  const profile = await getOrCreateProfile(supabase, user);

  if (!profile?.agency_id) {
    return [];
  }

  try {
    const { data: sets, error } = await supabase
      .from('lead_sets')
      .select('*')
      .eq('agency_id', profile.agency_id)
      .order('set_number', { ascending: false });

    if (error) {
      console.warn('Could not query lead_sets table, fallback:', error.message);
      return [];
    }

    const allSets: LeadSet[] = ((sets || []) as Record<string, unknown>[]).map((s) => {
      const meta = extractLeadSetMetadata(s);
      return {
        ...(s as unknown as LeadSet),
        pipeline_type: meta.pipeline_type,
        creator_name: meta.cleanCreatorName,
        allowed_user_ids: meta.allowed_user_ids,
      };
    });

    return allSets.filter((s) => (s.pipeline_type || 'lead') === pipelineType);
  } catch (err) {
    console.error('getLeadSetsAction exception:', err);
    return [];
  }
}

/**
 * Create a new Lead Set (Group)
 */
export async function createLeadSetAction(
  setName: string,
  creatorNameInput?: string,
  providedNextNumber?: number,
  pipelineType: 'lead' | 'yt_sorting' | 'client_lead' = 'lead'
): Promise<{ success: boolean; data?: LeadSet; error?: string }> {
  const t0 = Date.now();
  const supabase = await createClient();
  const tClient = Date.now();

  const { data: { user } } = await supabase.auth.getUser();
  const tUser = Date.now();

  if (!user) {
    return { success: false, error: 'Unauthorized' };
  }

  const profile = await getOrCreateProfile(supabase, user);
  const tProfile = Date.now();

  if (!profile?.agency_id) {
    return { success: false, error: 'Could not resolve agency profile' };
  }

  try {
    let nextSetNumber = providedNextNumber;
    if (!nextSetNumber) {
      const { data: latestSet } = await supabase
        .from('lead_sets')
        .select('set_number')
        .eq('agency_id', profile.agency_id)
        .order('set_number', { ascending: false })
        .limit(1)
        .maybeSingle();
      nextSetNumber = (latestSet?.set_number || 0) + 1;
    }
    const tNextNum = Date.now();

    const rawCreatorName = creatorNameInput?.trim() || profile.full_name || (user.email ? user.email.split('@')[0] : 'User');
    const serializedCreatorName = injectLeadSetMetadata(rawCreatorName, pipelineType);

    const { data, error } = await supabase
      .from('lead_sets')
      .insert([
        {
          agency_id: profile.agency_id,
          set_name: setName.trim() || `Set #${nextSetNumber}`,
          set_number: nextSetNumber,
          created_by: user.id,
          creator_name: serializedCreatorName,
        },
      ])
      .select()
      .single();
    const tInsert = Date.now();

    if (error) {
      return { success: false, error: error.message };
    }

    const meta = extractLeadSetMetadata(data);
    const cleanSet: LeadSet = {
      ...data,
      pipeline_type: meta.pipeline_type,
      creator_name: meta.cleanCreatorName,
      allowed_user_ids: meta.allowed_user_ids,
    };

    console.log(`⏱️ [createLeadSetAction Timing Breakdown]:
      - createClient: ${tClient - t0}ms
      - auth.getUser(): ${tUser - tClient}ms
      - getOrCreateProfile(): ${tProfile - tUser}ms
      - latestSet query: ${tNextNum - tProfile}ms
      - lead_sets.insert(): ${tInsert - tNextNum}ms
      - Total server action: ${Date.now() - t0}ms`);

    return { success: true, data: cleanSet };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Failed to create set';
    return { success: false, error: errorMsg };
  }
}

/**
 * Update a Lead Set (Rename, change creator, etc.)
 */
export async function updateLeadSetAction(
  setId: string,
  updates: { setName?: string; creatorName?: string; pipelineType?: 'lead' | 'yt_sorting'; allowedUserIds?: string[] }
): Promise<{ success: boolean; data?: LeadSet; error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Unauthorized' };
  }

  const profile = await getOrCreateProfile(supabase, user);

  if (!profile?.agency_id) {
    return { success: false, error: 'No agency found' };
  }

  try {
    const { data: currentSet } = await supabase
      .from('lead_sets')
      .select('*')
      .eq('id', setId)
      .eq('agency_id', profile.agency_id)
      .maybeSingle();

    if (!currentSet) {
      return { success: false, error: 'Set not found' };
    }

    const currentMeta = extractLeadSetMetadata(currentSet || {});
    const isOwner =
      profile.role === 'super_admin' ||
      (currentSet.created_by && currentSet.created_by === user.id) ||
      (!currentSet.created_by && currentMeta.cleanCreatorName && profile.full_name && currentMeta.cleanCreatorName.toLowerCase() === profile.full_name.toLowerCase());

    const hasAccess = isOwner || currentMeta.allowed_user_ids.includes(user.id);

    if (updates.allowedUserIds !== undefined && !isOwner) {
      return { success: false, error: 'Only the Set owner can manage access permissions.' };
    }

    if (!hasAccess) {
      return { success: false, error: 'Permission denied: You do not have edit access to this Set.' };
    }

    const newPipelineType = updates.pipelineType !== undefined ? updates.pipelineType : currentMeta.pipeline_type;
    const rawCreatorName = updates.creatorName !== undefined ? updates.creatorName.trim() : currentMeta.cleanCreatorName;
    const newAllowedUserIds = updates.allowedUserIds !== undefined ? updates.allowedUserIds : currentMeta.allowed_user_ids;
    const serializedCreatorName = injectLeadSetMetadata(rawCreatorName, newPipelineType, newAllowedUserIds);

    const updatePayload: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
      creator_name: serializedCreatorName,
    };

    if (updates.setName !== undefined) {
      updatePayload.set_name = updates.setName.trim();
    }

    const [setUpdateResult] = await Promise.all([
      supabase
        .from('lead_sets')
        .update(updatePayload)
        .eq('id', setId)
        .eq('agency_id', profile.agency_id)
        .select()
        .single(),
      updates.setName
        ? supabase
            .from('guests')
            .update({ set_name: updates.setName.trim() })
            .eq('set_id', setId)
            .eq('agency_id', profile.agency_id)
        : Promise.resolve(null),
    ]);

    const { data, error } = setUpdateResult;

    if (error) {
      return { success: false, error: error.message };
    }

    const meta = extractLeadSetMetadata(data);
    const cleanSet: LeadSet = {
      ...data,
      pipeline_type: meta.pipeline_type,
      creator_name: meta.cleanCreatorName,
      allowed_user_ids: meta.allowed_user_ids,
    };

    // Bell notifications: the people who just got access, and the owner who gave it
    if (updates.allowedUserIds !== undefined) {
      const added = newlyAdded(currentMeta.allowed_user_ids, meta.allowed_user_ids);
      if (added.length > 0) {
        await notifySetAccessGranted({
          actorId: user.id,
          actorName: profile.full_name || (user.email ? user.email.split('@')[0] : ''),
          setId,
          setName: cleanSet.set_name || '',
          addedUserIds: added,
        });
      }
    }

    return { success: true, data: cleanSet };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Failed to update set';
    return { success: false, error: errorMsg };
  }
}

/**
 * Delete a Lead Set (Group)
 */
export async function deleteLeadSetAction(
  setId: string,
  deleteLeadsAlso: boolean = false
): Promise<{ success: boolean; error?: string }> {
  const t0 = Date.now();
  const supabase = await createClient();
  const tClient = Date.now();

  const { data: { user } } = await supabase.auth.getUser();
  const tUser = Date.now();

  if (!user) {
    return { success: false, error: 'Unauthorized' };
  }

  const profile = await getOrCreateProfile(supabase, user);
  const tProfile = Date.now();

  if (!profile?.agency_id) {
    return { success: false, error: 'No agency found' };
  }

  try {
    const { data: currentSet } = await supabase
      .from('lead_sets')
      .select('*')
      .eq('id', setId)
      .eq('agency_id', profile.agency_id)
      .maybeSingle();

    if (!currentSet) {
      return { success: false, error: 'Set not found' };
    }

    const currentMeta = extractLeadSetMetadata(currentSet || {});
    const isOwner =
      (currentSet.created_by && currentSet.created_by === user.id) ||
      (!currentSet.created_by && currentMeta.cleanCreatorName && profile.full_name && currentMeta.cleanCreatorName.toLowerCase() === profile.full_name.toLowerCase()) ||
      (!currentSet.created_by && !currentMeta.cleanCreatorName && profile.role === 'agency_owner');

    if (!isOwner) {
      return { success: false, error: 'Permission denied: Only the Set owner can delete this Set.' };
    }
    if (deleteLeadsAlso) {
      // Delete non-locked leads in this set and delete lead_set concurrently
      await Promise.all([
        supabase
          .from('guests')
          .delete()
          .eq('set_id', setId)
          .eq('agency_id', profile.agency_id)
          .not('status', 'in', '("ongoing","edited")'),
        supabase
          .from('lead_sets')
          .delete()
          .eq('id', setId)
          .eq('agency_id', profile.agency_id),
      ]);

      // Unassign any preserved ongoing/edited leads
      await supabase
        .from('guests')
        .update({ set_id: null, set_name: '', set_number: null })
        .eq('set_id', setId)
        .eq('agency_id', profile.agency_id);
    } else {
      // Unassign leads from this set and delete the set concurrently
      await Promise.all([
        supabase
          .from('guests')
          .update({ set_id: null, set_name: '', set_number: null })
          .eq('set_id', setId)
          .eq('agency_id', profile.agency_id),
        supabase
          .from('lead_sets')
          .delete()
          .eq('id', setId)
          .eq('agency_id', profile.agency_id),
      ]);
    }
    const tDelete = Date.now();

    console.log(`⏱️ [deleteLeadSetAction Timing Breakdown]:
      - createClient: ${tClient - t0}ms
      - auth.getUser(): ${tUser - tClient}ms
      - getOrCreateProfile(): ${tProfile - tUser}ms
      - DB Delete/Unassign: ${tDelete - tProfile}ms
      - Total server action: ${Date.now() - t0}ms`);

    return { success: true };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Failed to delete set';
    return { success: false, error: errorMsg };
  }
}
