'use server';

import { createClient } from '@/lib/supabase/server';
import { Guest } from '@/types/crm';
import { revalidatePath } from 'next/cache';
import { getOrCreateProfile } from '@/lib/profiles';
import { extractGuestMetadata, injectGuestMetadata } from '@/lib/metadataSerializer';
import { touchLeadSetUpdated } from './sets';

/**
 * Fetch all guests for the active user's agency
 */
export async function getGuestsAction(pipelineType: 'lead' | 'yt_sorting' = 'lead'): Promise<Guest[]> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return [];
  }

  const profile = await getOrCreateProfile(supabase, user);

  if (!profile?.agency_id) {
    return [];
  }

  let query = supabase
    .from('guests')
    .select('id, agency_id, set_id, set_name, set_number, name, company, website, youtube, linkedin, email, episode, episode_link, confidence, icp_tier, outreach_channel, role, status, touches, notes, created_by, created_at, updated_at')
    .eq('agency_id', profile.agency_id);

  // If manager, editor or client, only fetch leads assigned to them (e.g. sample edits)
  if (profile.role === 'editor' || profile.role === 'manager' || profile.role === 'client') {
    query = query.eq('outreach_channel', 'sample');
  }

  const { data, error } = await query
    .order('created_at', { ascending: false })
    .order('id', { ascending: true });

  if (error) {
    console.error('Error fetching guests:', error);
    return [];
  }

  const allGuests: Guest[] = ((data || []) as Record<string, unknown>[]).map((g) => {
    const meta = extractGuestMetadata(g);
    return {
      ...(g as unknown as Guest),
      pipeline_type: meta.pipeline_type,
      potential: meta.potential,
      linkedin_status: meta.linkedin_status,
      linkedin_touches: meta.linkedin_touches,
      notes: meta.cleanNotes,
      touches: Array.isArray(g.touches) ? (g.touches as string[]) : [],
    };
  });

  return allGuests.filter((g) => (g.pipeline_type || 'lead') === pipelineType);
}

/**
 * Create or Direct Publish a new Guest
 */
export async function createGuestAction(
  guestData: Partial<Guest>,
  pipelineType: 'lead' | 'yt_sorting' = 'lead'
): Promise<{ success: boolean; data?: Guest; error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Unauthorized' };
  }

  const profile = await getOrCreateProfile(supabase, user);

  if (!profile?.agency_id) {
    return { success: false, error: 'No agency found for user' };
  }

  const targetPipelineType = guestData.pipeline_type || pipelineType || 'lead';

  // Permission guard: If adding to a specific set, verify the user owns the set
  if (guestData.set_id) {
    const { data: targetSet } = await supabase
      .from('lead_sets')
      .select('created_by')
      .eq('id', guestData.set_id)
      .eq('agency_id', profile.agency_id)
      .maybeSingle();

    if (targetSet?.created_by && targetSet.created_by !== user.id) {
      return { success: false, error: 'You do not have permission to add leads to another user\'s set.' };
    }
  }

  // Admin / Direct publish
  if (profile.can_direct_publish || profile.role === 'agency_owner' || profile.role === 'super_admin') {
    const rawNotes = guestData.notes || '';
    const serializedNotes = injectGuestMetadata(
      rawNotes,
      guestData.linkedin_status || 'new',
      guestData.linkedin_touches || [],
      targetPipelineType,
      guestData.potential || 'unmapped',
      guestData.raw_data
    );

    const insertPayload: Record<string, unknown> = {
      agency_id: profile.agency_id,
      set_id: guestData.set_id || null,
      set_name: guestData.set_name || '',
      set_number: guestData.set_number ?? null,
      name: guestData.name || '',
      company: guestData.company || '',
      website: guestData.website || '',
      youtube: guestData.youtube || '',
      linkedin: guestData.linkedin || '',
      email: guestData.email || '',
      episode: guestData.episode || '',
      episode_link: guestData.episode_link || '',
      confidence: guestData.confidence || 'Medium',
      icp_tier: guestData.icp_tier || 'unmapped',
      outreach_channel: guestData.outreach_channel || 'unmapped',
      role: guestData.role || '',
      status: guestData.status || 'new',
      touches: guestData.touches || [],
      notes: serializedNotes,
      created_by: user.id,
    };

    const { data, error } = await supabase
      .from('guests')
      .insert([insertPayload])
      .select()
      .single();

    if (error) {
      return { success: false, error: error.message };
    }

    if (guestData.set_id) {
      await touchLeadSetUpdated(supabase, profile.agency_id, guestData.set_id);
    }

    const meta = extractGuestMetadata(data);
    const cleanResult: Guest = {
      ...data,
      pipeline_type: meta.pipeline_type,
      potential: meta.potential,
      linkedin_status: meta.linkedin_status,
      linkedin_touches: meta.linkedin_touches,
      raw_data: meta.raw_data,
      notes: meta.cleanNotes,
    };

    revalidatePath('/dashboard/pipeline');
    revalidatePath('/dashboard/yt-sorting');
    revalidatePath('/dashboard');
    return { success: true, data: cleanResult };
  }

  // Editor Proposal
  const { data, error } = await supabase
    .from('change_requests')
    .insert([
      {
        agency_id: profile.agency_id,
        guest_id: null,
        author_id: user.id,
        action_type: 'CREATE',
        proposed_data: { ...guestData, pipeline_type: targetPipelineType },
        diff_summary: { create: { from: null, to: guestData.name } },
        status: 'pending',
      },
    ])
    .select()
    .single();

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath('/dashboard/pipeline');
  revalidatePath('/dashboard/yt-sorting');
  return { success: true, data };
}

/**
 * Update a Guest (Direct update for all agency users)
 */
export async function updateGuestAction(
  guestId: string,
  updatedFields: Partial<Guest>
): Promise<{ success: boolean; data?: Guest; error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Unauthorized' };
  }

  const profile = await getOrCreateProfile(supabase, user);

  if (!profile?.agency_id) {
    return { success: false, error: 'No agency found' };
  }

  // First fetch the current row to prepare metadata and guard against invalid changes
  const { data: currentGuest } = await supabase
    .from('guests')
    .select('*')
    .eq('id', guestId)
    .eq('agency_id', profile.agency_id)
    .maybeSingle();

  if (!currentGuest) {
    return { success: false, error: 'Lead not found' };
  }

  // Permission guard: Only the creator of the set (or lead) can edit this lead
  if (currentGuest.set_id) {
    const { data: parentSet } = await supabase
      .from('lead_sets')
      .select('created_by')
      .eq('id', currentGuest.set_id)
      .eq('agency_id', profile.agency_id)
      .maybeSingle();

    if (parentSet?.created_by && parentSet.created_by !== user.id) {
      return { success: false, error: 'You do not have permission to edit leads in another user\'s set.' };
    }
  } else if (currentGuest.created_by && currentGuest.created_by !== user.id) {
    return { success: false, error: 'You do not have permission to edit this lead.' };
  }

  // Guard: Strategy status cannot be changed away from 'sample' if status is ongoing or edited
  if (
    updatedFields.outreach_channel !== undefined &&
    updatedFields.outreach_channel !== 'sample' &&
    (currentGuest?.status === 'ongoing' || currentGuest?.status === 'edited')
  ) {
    return {
      success: false,
      error: `Strategy status cannot be changed because this lead is currently ${currentGuest.status}.`,
    };
  }

  const currentMeta = extractGuestMetadata(currentGuest || {});

  const newLinkedinStatus =
    updatedFields.linkedin_status !== undefined ? updatedFields.linkedin_status : currentMeta.linkedin_status;
  const newLinkedinTouches =
    updatedFields.linkedin_touches !== undefined ? updatedFields.linkedin_touches : currentMeta.linkedin_touches;
  const newPipelineType =
    updatedFields.pipeline_type !== undefined ? updatedFields.pipeline_type : currentMeta.pipeline_type;
  const newPotential =
    updatedFields.potential !== undefined ? updatedFields.potential : currentMeta.potential;
  const newRawData =
    updatedFields.raw_data !== undefined ? updatedFields.raw_data : currentMeta.raw_data;
  const rawNotes =
    updatedFields.notes !== undefined ? updatedFields.notes : currentMeta.cleanNotes;

  const serializedNotes = injectGuestMetadata(rawNotes, newLinkedinStatus, newLinkedinTouches, newPipelineType, newPotential, newRawData);

  // Prepare safe payload removing unsupported columns from direct DB update if they don't exist
  const safePayload: Record<string, unknown> = {
    ...updatedFields,
    notes: serializedNotes,
    updated_at: new Date().toISOString(),
  };
  delete safePayload.linkedin_status;
  delete safePayload.linkedin_touches;
  delete safePayload.pipeline_type;
  delete safePayload.potential;
  delete safePayload.raw_data;

  const { data, error } = await supabase
    .from('guests')
    .update(safePayload)
    .eq('id', guestId)
    .eq('agency_id', profile.agency_id)
    .select()
    .single();

  if (error) {
    console.error('updateGuestAction error:', error);
    return { success: false, error: error.message };
  }

  const resultMeta = extractGuestMetadata(data);
  const cleanResult: Guest = {
    ...data,
    pipeline_type: resultMeta.pipeline_type,
    potential: resultMeta.potential,
    linkedin_status: resultMeta.linkedin_status,
    linkedin_touches: resultMeta.linkedin_touches,
    raw_data: resultMeta.raw_data,
    notes: resultMeta.cleanNotes,
  };

  revalidatePath('/dashboard/pipeline');
  revalidatePath('/dashboard/yt-sorting');
  revalidatePath('/dashboard/editors');
  return { success: true, data: cleanResult };
}

/**
 * Delete a Guest
 */
export async function deleteGuestAction(guestId: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Unauthorized' };
  }

  const profile = await getOrCreateProfile(supabase, user);

  if (!profile?.agency_id) {
    return { success: false, error: 'No agency found' };
  }

  if (profile.can_direct_publish || profile.role === 'agency_owner' || profile.role === 'super_admin') {
    const { data: targetGuest } = await supabase
      .from('guests')
      .select('id, status, set_id, created_by')
      .eq('id', guestId)
      .eq('agency_id', profile.agency_id)
      .maybeSingle();

    if (!targetGuest) {
      return { success: false, error: 'Lead not found' };
    }

    // Permission guard: Only the creator of the set (or lead) can delete this lead
    if (targetGuest.set_id) {
      const { data: parentSet } = await supabase
        .from('lead_sets')
        .select('created_by')
        .eq('id', targetGuest.set_id)
        .eq('agency_id', profile.agency_id)
        .maybeSingle();

      if (parentSet?.created_by && parentSet.created_by !== user.id) {
        return { success: false, error: 'You do not have permission to delete leads in another user\'s set.' };
      }
    } else if (targetGuest.created_by && targetGuest.created_by !== user.id) {
      return { success: false, error: 'You do not have permission to delete this lead.' };
    }

    if (targetGuest.status === 'ongoing' || targetGuest.status === 'edited') {
      return {
        success: false,
        error: `This lead cannot be deleted because its client edit status is currently ${targetGuest.status}.`,
      };
    }

    const { error } = await supabase
      .from('guests')
      .delete()
      .eq('id', guestId)
      .eq('agency_id', profile.agency_id);

    if (error) {
      return { success: false, error: error.message };
    }

    if (targetGuest?.set_id) {
      await touchLeadSetUpdated(supabase, profile.agency_id, targetGuest.set_id);
    }

    revalidatePath('/dashboard/pipeline');
    revalidatePath('/dashboard/yt-sorting');
    revalidatePath('/dashboard');
    return { success: true };
  }

  return { success: false, error: 'Editors cannot delete directly' };
}

/**
 * Bulk Delete Guests
 */
export async function bulkDeleteGuestsAction(guestIds: string[]): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Unauthorized' };
  }

  const profile = await getOrCreateProfile(supabase, user);

  if (!profile?.agency_id) {
    return { success: false, error: 'No agency found' };
  }

  if (profile.can_direct_publish || profile.role === 'agency_owner' || profile.role === 'super_admin') {
    const { data: targetGuests } = await supabase
      .from('guests')
      .select('id, status, set_id, created_by')
      .in('id', guestIds)
      .eq('agency_id', profile.agency_id);

    const eligibleGuests = (targetGuests || []).filter(
      (g) => g.status !== 'ongoing' && g.status !== 'edited'
    );

    // Permission guard: check parent sets
    const targetSetIds = Array.from(new Set(eligibleGuests.map((g) => g.set_id).filter(Boolean))) as string[];
    const authorizedSetIds = new Set<string>();
    if (targetSetIds.length > 0) {
      const { data: parentSets } = await supabase
        .from('lead_sets')
        .select('id, created_by')
        .in('id', targetSetIds)
        .eq('agency_id', profile.agency_id);

      (parentSets || []).forEach((s) => {
        if (!s.created_by || s.created_by === user.id) {
          authorizedSetIds.add(s.id);
        }
      });
    }

    const authorizedGuests = eligibleGuests.filter((g) => {
      if (g.set_id) {
        return authorizedSetIds.has(g.set_id);
      }
      return !g.created_by || g.created_by === user.id;
    });

    const eligibleIds = authorizedGuests.map((g) => g.id);

    if (eligibleIds.length === 0) {
      return {
        success: false,
        error: 'You do not have permission to delete the selected leads (they belong to another user\'s set).',
      };
    }

    const { error } = await supabase
      .from('guests')
      .delete()
      .in('id', eligibleIds)
      .eq('agency_id', profile.agency_id);

    if (error) {
      return { success: false, error: error.message };
    }

    const setIds = Array.from(new Set(eligibleGuests.map((g) => g.set_id).filter(Boolean)));
    for (const sId of setIds) {
      await touchLeadSetUpdated(supabase, profile.agency_id, sId);
    }

    revalidatePath('/dashboard/pipeline');
    revalidatePath('/dashboard/yt-sorting');
    revalidatePath('/dashboard');
    return { success: true };
  }

  return { success: false, error: 'Editors cannot delete directly' };
}

/**
 * Bulk Update Guests
 */
export async function bulkUpdateGuestsAction(
  guestIds: string[],
  updatedFields: Partial<Guest>
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Unauthorized' };
  }

  const profile = await getOrCreateProfile(supabase, user);

  if (!profile?.agency_id) {
    return { success: false, error: 'No agency found' };
  }

  if (
    updatedFields.linkedin_status !== undefined ||
    updatedFields.linkedin_touches !== undefined ||
    updatedFields.pipeline_type !== undefined ||
    updatedFields.potential !== undefined ||
    updatedFields.raw_data !== undefined ||
    updatedFields.notes !== undefined
  ) {
    const { data: targetGuests } = await supabase
      .from('guests')
      .select('*')
      .in('id', guestIds)
      .eq('agency_id', profile.agency_id);

    for (const g of targetGuests || []) {
      const currentMeta = extractGuestMetadata(g);
      const newLinkedinStatus =
        updatedFields.linkedin_status !== undefined ? updatedFields.linkedin_status : currentMeta.linkedin_status;
      const newLinkedinTouches =
        updatedFields.linkedin_touches !== undefined ? updatedFields.linkedin_touches : currentMeta.linkedin_touches;
      const newPipelineType =
        updatedFields.pipeline_type !== undefined ? updatedFields.pipeline_type : currentMeta.pipeline_type;
      const newPotential =
        updatedFields.potential !== undefined ? updatedFields.potential : currentMeta.potential;
      const newRawData =
        updatedFields.raw_data !== undefined ? updatedFields.raw_data : currentMeta.raw_data;
      const rawNotes =
        updatedFields.notes !== undefined ? updatedFields.notes : currentMeta.cleanNotes;

      const serializedNotes = injectGuestMetadata(rawNotes, newLinkedinStatus, newLinkedinTouches, newPipelineType, newPotential, newRawData);

      const safePayload: Record<string, unknown> = {
        ...updatedFields,
        notes: serializedNotes,
        updated_at: new Date().toISOString(),
      };
      delete safePayload.linkedin_status;
      delete safePayload.linkedin_touches;
      delete safePayload.pipeline_type;
      delete safePayload.potential;
      delete safePayload.raw_data;

      await supabase
        .from('guests')
        .update(safePayload)
        .eq('id', g.id)
        .eq('agency_id', profile.agency_id);
    }
  } else {
    const safePayload: Record<string, unknown> = {
      ...updatedFields,
      updated_at: new Date().toISOString(),
    };
    delete safePayload.linkedin_status;
    delete safePayload.linkedin_touches;
    delete safePayload.pipeline_type;
    delete safePayload.potential;

    const { error } = await supabase
      .from('guests')
      .update(safePayload)
      .in('id', guestIds)
      .eq('agency_id', profile.agency_id);

    if (error) {
      console.error('bulkUpdateGuestsAction error:', error);
      return { success: false, error: error.message };
    }
  }

  revalidatePath('/dashboard/pipeline');
  revalidatePath('/dashboard/yt-sorting');
  revalidatePath('/dashboard/editors');
  revalidatePath('/dashboard');
  return { success: true };
}

/**
 * Bulk Import Guests (CSV/Excel) into a specific Set
 */
export async function bulkImportGuestsAction(
  guestsList: Partial<Guest>[],
  setInfo?: { setId?: string; setName?: string; setNumber?: number },
  pipelineType: 'lead' | 'yt_sorting' = 'lead'
): Promise<{ success: boolean; count?: number; data?: Guest[]; updatedSetTime?: string; error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Unauthorized' };
  }

  const profile = await getOrCreateProfile(supabase, user);

  if (!profile?.agency_id) {
    return { success: false, error: 'Could not resolve agency profile' };
  }

  const targetPipelineType = pipelineType || 'lead';

  // Permission guard: If importing into an existing set, verify set creator
  if (setInfo?.setId) {
    const { data: parentSet } = await supabase
      .from('lead_sets')
      .select('created_by')
      .eq('id', setInfo.setId)
      .eq('agency_id', profile.agency_id)
      .maybeSingle();

    if (parentSet?.created_by && parentSet.created_by !== user.id) {
      return { success: false, error: 'You do not have permission to import leads into another user\'s set.' };
    }
  }

  const rows = guestsList.map((g, idx) => {
    const rawNotes = g.notes || '';
    const itemPipelineType = g.pipeline_type || targetPipelineType;
    const serializedNotes = injectGuestMetadata(
      rawNotes,
      g.linkedin_status || 'new',
      g.linkedin_touches || [],
      itemPipelineType,
      g.potential || 'unmapped',
      g.raw_data
    );
    const baseTime = Date.now();
    return {
      agency_id: profile.agency_id,
      set_id: setInfo?.setId || g.set_id || null,
      set_name: setInfo?.setName || g.set_name || '',
      set_number: setInfo?.setNumber ?? g.set_number ?? null,
      name: g.name || 'Unnamed Guest',
      company: g.company || '',
      website: g.website || '',
      youtube: g.youtube || '',
      linkedin: g.linkedin || '',
      email: g.email || '',
      episode: g.episode || '',
      episode_link: g.episode_link || '',
      confidence: g.confidence || 'Medium',
      icp_tier: g.icp_tier || 'unmapped',
      outreach_channel: g.outreach_channel || 'unmapped',
      role: g.role || '',
      status: g.status || 'new',
      touches: g.touches || [],
      notes: serializedNotes,
      created_by: user.id,
      created_at: new Date(baseTime - idx * 10).toISOString(),
    };
  });

  const { data, error } = await supabase.from('guests').insert(rows).select();

  if (error) {
    console.error('Supabase bulk insert error:', error);
    return { success: false, error: error.message };
  }

  let updatedSetTime: string | null = null;
  if (setInfo?.setId) {
    updatedSetTime = await touchLeadSetUpdated(supabase, profile.agency_id, setInfo.setId);
  }

  const cleanData: Guest[] = ((data || []) as Record<string, unknown>[]).map((g) => {
    const meta = extractGuestMetadata(g);
    return {
      ...(g as unknown as Guest),
      pipeline_type: meta.pipeline_type,
      potential: meta.potential,
      linkedin_status: meta.linkedin_status,
      linkedin_touches: meta.linkedin_touches,
      raw_data: meta.raw_data,
      notes: meta.cleanNotes,
    };
  });

  revalidatePath('/dashboard/pipeline');
  revalidatePath('/dashboard/yt-sorting');
  return {
    success: true,
    count: cleanData.length,
    data: cleanData,
    updatedSetTime: updatedSetTime || undefined,
  };
}

/**
 * Fetch minimal lead identifiers for cross-pipeline duplicate detection
 */
export async function getAllAgencyLeadsForDeduplicationAction(): Promise<{
  success: boolean;
  data?: {
    id: string;
    name: string;
    company: string;
    website: string;
    youtube: string;
    linkedin: string;
    email: string;
    set_id?: string | null;
    set_name?: string | null;
    pipeline_type?: string;
  }[];
  error?: string;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Unauthorized' };
  }

  const profile = await getOrCreateProfile(supabase, user);
  if (!profile?.agency_id) {
    return { success: false, error: 'No agency found' };
  }

  const { data, error } = await supabase
    .from('guests')
    .select('id, name, company, website, youtube, linkedin, email, set_id, set_name, notes')
    .eq('agency_id', profile.agency_id);

  if (error) {
    return { success: false, error: error.message };
  }

  const clean = (data || []).map((g) => {
    const meta = extractGuestMetadata(g);
    return {
      id: g.id as string,
      name: (g.name || '') as string,
      company: (g.company || '') as string,
      website: (g.website || '') as string,
      youtube: (g.youtube || '') as string,
      linkedin: (g.linkedin || '') as string,
      email: (g.email || '') as string,
      set_id: g.set_id as string | null,
      set_name: g.set_name as string | null,
      pipeline_type: meta.pipeline_type || 'lead',
    };
  });

  return { success: true, data: clean };
}

