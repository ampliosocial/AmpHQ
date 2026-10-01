'use server';

import { createClient } from '@/lib/supabase/server';
import { Guest, ChangeRequest, Profile, LeadSet } from '@/types/crm';
import { revalidatePath } from 'next/cache';
import { cache } from 'react';

/**
 * Helper to ensure a profile exists for the user (cached per request)
 */
export const getOrCreateProfile = cache(async (supabase: any, user: any): Promise<Profile | null> => {
  try {
    const { data: profile, error: profileErr } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle();

    if (profile && profile.agency_id) {
      return profile as Profile;
    }

    // Try finding any existing agency
    let agencyId: string | null = null;
    const { data: existingAgencies } = await supabase
      .from('agencies')
      .select('id')
      .limit(1);

    if (existingAgencies && existingAgencies.length > 0) {
      agencyId = existingAgencies[0].id;
    } else {
      const { data: newAgency, error: agencyErr } = await supabase
        .from('agencies')
        .insert([{ name: 'Feelz Films Agency' }])
        .select('id')
        .single();
      if (agencyErr) {
        console.error('Agency insert error:', agencyErr);
      }
      agencyId = newAgency?.id || null;
    }

    if (!agencyId) {
      console.error('Failed to create or find agency');
      return null;
    }

    // Upsert profile
    const { data: upsertedProfile, error: upsertErr } = await supabase
      .from('profiles')
      .upsert({
        id: user.id,
        agency_id: agencyId,
        full_name: user.email ? user.email.split('@')[0] : 'Admin User',
        role: 'agency_owner',
        can_direct_publish: true,
      })
      .select('*')
      .single();

    if (upsertErr) {
      console.error('Profile upsert error message:', upsertErr.message, upsertErr.details, upsertErr.hint);
    }

    return (upsertedProfile as Profile) || {
      id: user.id,
      agency_id: agencyId,
      full_name: user.email ? user.email.split('@')[0] : 'Admin User',
      role: 'agency_owner',
      assigned_channels: [],
      can_direct_publish: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
  } catch (err) {
    console.error('getOrCreateProfile exception:', err);
    return null;
  }
});

/**
 * Touch lead_sets updated_at timestamp whenever leads are added, deleted, or updated in that set
 */
async function touchLeadSetUpdated(supabase: any, agencyId: string, setId?: string | null): Promise<string | null> {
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

// Helpers for serializing/deserializing LinkedIn metadata transparently if database columns do not exist
function extractLinkedinMeta(row: any): { linkedin_status: string; linkedin_touches: string[]; cleanNotes: string } {
  let linkedin_status = row.linkedin_status || 'new';
  let linkedin_touches = Array.isArray(row.linkedin_touches) ? row.linkedin_touches : [];
  let cleanNotes = row.notes || '';

  if (cleanNotes && cleanNotes.includes('<!--__GR_META__:')) {
    try {
      const match = cleanNotes.match(/<!--__GR_META__:([\s\S]*?)-->/);
      if (match && match[1]) {
        const meta = JSON.parse(match[1]);
        if (meta.linkedin_status && !row.linkedin_status) {
          linkedin_status = meta.linkedin_status;
        }
        if (Array.isArray(meta.linkedin_touches) && (!row.linkedin_touches || row.linkedin_touches.length === 0)) {
          linkedin_touches = meta.linkedin_touches;
        }
        cleanNotes = cleanNotes.replace(/<!--__GR_META__:[\s\S]*?-->\n?/, '');
      }
    } catch {
      // Fallback
    }
  }

  return { linkedin_status, linkedin_touches, cleanNotes };
}

function injectLinkedinMeta(
  notes: string | undefined,
  currentLinkedinStatus: string | undefined,
  currentLinkedinTouches: string[] | undefined
): string {
  let baseNotes = notes || '';
  let meta: { linkedin_status?: string; linkedin_touches?: string[] } = {};

  if (baseNotes.includes('<!--__GR_META__:')) {
    try {
      const match = baseNotes.match(/<!--__GR_META__:([\s\S]*?)-->/);
      if (match && match[1]) {
        meta = JSON.parse(match[1]);
        baseNotes = baseNotes.replace(/<!--__GR_META__:[\s\S]*?-->\n?/, '');
      }
    } catch {
      // Ignore
    }
  }

  if (currentLinkedinStatus !== undefined) {
    meta.linkedin_status = currentLinkedinStatus;
  }
  if (currentLinkedinTouches !== undefined) {
    meta.linkedin_touches = currentLinkedinTouches;
  }

  const metaString = `<!--__GR_META__:${JSON.stringify(meta)}-->\n`;
  return `${metaString}${baseNotes}`;
}

/**
 * Fetch all guests for the active user's agency
 */
export async function getGuestsAction(): Promise<Guest[]> {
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
    .select('*')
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

  return (data || []).map((g: any) => {
    const meta = extractLinkedinMeta(g);
    return {
      ...g,
      linkedin_status: meta.linkedin_status,
      linkedin_touches: meta.linkedin_touches,
      notes: meta.cleanNotes,
      touches: Array.isArray(g.touches) ? g.touches : [],
    };
  });
}

/**
 * Create or Direct Publish a new Guest
 */
export async function createGuestAction(guestData: Partial<Guest>): Promise<{ success: boolean; data?: Guest; error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Unauthorized' };
  }

  const profile = await getOrCreateProfile(supabase, user);

  if (!profile?.agency_id) {
    return { success: false, error: 'No agency found for user' };
  }

  // Admin / Direct publish
  if (profile.can_direct_publish || profile.role === 'agency_owner' || profile.role === 'super_admin') {
    const rawNotes = guestData.notes || '';
    const serializedNotes = injectLinkedinMeta(rawNotes, guestData.linkedin_status || 'new', guestData.linkedin_touches || []);

    const insertPayload: Record<string, any> = {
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

    const meta = extractLinkedinMeta(data);
    const cleanResult: Guest = {
      ...data,
      linkedin_status: meta.linkedin_status,
      linkedin_touches: meta.linkedin_touches,
      notes: meta.cleanNotes,
    };

    revalidatePath('/dashboard/pipeline');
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
        proposed_data: guestData,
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

  const currentMeta = extractLinkedinMeta(currentGuest || {});

  const newLinkedinStatus =
    updatedFields.linkedin_status !== undefined ? updatedFields.linkedin_status : currentMeta.linkedin_status;
  const newLinkedinTouches =
    updatedFields.linkedin_touches !== undefined ? updatedFields.linkedin_touches : currentMeta.linkedin_touches;
  const rawNotes =
    updatedFields.notes !== undefined ? updatedFields.notes : currentMeta.cleanNotes;

  const serializedNotes = injectLinkedinMeta(rawNotes, newLinkedinStatus, newLinkedinTouches);

  // Prepare safe payload removing unsupported columns from direct DB update if they don't exist
  const safePayload: Record<string, any> = {
    ...updatedFields,
    notes: serializedNotes,
    updated_at: new Date().toISOString(),
  };
  delete safePayload.linkedin_status;
  delete safePayload.linkedin_touches;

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

  const resultMeta = extractLinkedinMeta(data);
  const cleanResult: Guest = {
    ...data,
    linkedin_status: resultMeta.linkedin_status,
    linkedin_touches: resultMeta.linkedin_touches,
    notes: resultMeta.cleanNotes,
  };

  revalidatePath('/dashboard/pipeline');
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
    // Check if guest exists and whether its editing status is ongoing or edited
    const { data: targetGuest } = await supabase
      .from('guests')
      .select('id, status, set_id')
      .eq('id', guestId)
      .eq('agency_id', profile.agency_id)
      .maybeSingle();

    if (!targetGuest) {
      return { success: false, error: 'Lead not found' };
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
    // Find any affected set IDs and exclude locked leads (ongoing or edited)
    const { data: targetGuests } = await supabase
      .from('guests')
      .select('id, status, set_id')
      .in('id', guestIds)
      .eq('agency_id', profile.agency_id);

    const eligibleGuests = (targetGuests || []).filter(
      (g) => g.status !== 'ongoing' && g.status !== 'edited'
    );
    const eligibleIds = eligibleGuests.map((g) => g.id);

    if (eligibleIds.length === 0) {
      return {
        success: false,
        error: 'None of the selected leads could be deleted because their status is ongoing or edited.',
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

  // If updating linkedin fields or notes, update with metadata preservation for each guest
  if (
    updatedFields.linkedin_status !== undefined ||
    updatedFields.linkedin_touches !== undefined ||
    updatedFields.notes !== undefined
  ) {
    const { data: targetGuests } = await supabase
      .from('guests')
      .select('*')
      .in('id', guestIds)
      .eq('agency_id', profile.agency_id);

    for (const g of targetGuests || []) {
      const currentMeta = extractLinkedinMeta(g);
      const newLinkedinStatus =
        updatedFields.linkedin_status !== undefined ? updatedFields.linkedin_status : currentMeta.linkedin_status;
      const newLinkedinTouches =
        updatedFields.linkedin_touches !== undefined ? updatedFields.linkedin_touches : currentMeta.linkedin_touches;
      const rawNotes =
        updatedFields.notes !== undefined ? updatedFields.notes : currentMeta.cleanNotes;

      const serializedNotes = injectLinkedinMeta(rawNotes, newLinkedinStatus, newLinkedinTouches);

      const safePayload: Record<string, any> = {
        ...updatedFields,
        notes: serializedNotes,
        updated_at: new Date().toISOString(),
      };
      delete safePayload.linkedin_status;
      delete safePayload.linkedin_touches;

      await supabase
        .from('guests')
        .update(safePayload)
        .eq('id', g.id)
        .eq('agency_id', profile.agency_id);
    }
  } else {
    const safePayload: Record<string, any> = {
      ...updatedFields,
      updated_at: new Date().toISOString(),
    };
    delete safePayload.linkedin_status;
    delete safePayload.linkedin_touches;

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
  revalidatePath('/dashboard/editors');
  revalidatePath('/dashboard');
  return { success: true };
}

/**
 * Fetch all Lead Sets for the agency
 */
export async function getLeadSetsAction(): Promise<LeadSet[]> {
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

    return (sets || []) as LeadSet[];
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
  providedNextNumber?: number
): Promise<{ success: boolean; data?: LeadSet; error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Unauthorized' };
  }

  const profile = await getOrCreateProfile(supabase, user);

  if (!profile?.agency_id) {
    return { success: false, error: 'Could not resolve agency profile' };
  }

  try {
    let nextSetNumber = providedNextNumber;
    if (!nextSetNumber) {
      // Determine next set number if not passed
      const { data: latestSet } = await supabase
        .from('lead_sets')
        .select('set_number')
        .eq('agency_id', profile.agency_id)
        .order('set_number', { ascending: false })
        .limit(1)
        .maybeSingle();
      nextSetNumber = (latestSet?.set_number || 0) + 1;
    }

    const creatorName = creatorNameInput?.trim() || profile.full_name || user.email?.split('@')[0] || 'Admin';

    const { data, error } = await supabase
      .from('lead_sets')
      .insert([
        {
          agency_id: profile.agency_id,
          set_name: setName.trim() || `Set #${nextSetNumber}`,
          set_number: nextSetNumber,
          created_by: user.id,
          creator_name: creatorName,
        },
      ])
      .select()
      .single();

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true, data: data as LeadSet };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to create set' };
  }
}

/**
 * Update a Lead Set (Rename, change creator, etc.)
 */
export async function updateLeadSetAction(
  setId: string,
  updates: { setName?: string; creatorName?: string }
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
    const updatePayload: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };

    if (updates.setName !== undefined) {
      updatePayload.set_name = updates.setName.trim();
    }
    if (updates.creatorName !== undefined) {
      updatePayload.creator_name = updates.creatorName.trim();
    }

    const { data, error } = await supabase
      .from('lead_sets')
      .update(updatePayload)
      .eq('id', setId)
      .eq('agency_id', profile.agency_id)
      .select()
      .single();

    if (error) {
      return { success: false, error: error.message };
    }

    // Also update denormalized set_name on guests in this set
    if (updates.setName) {
      await supabase
        .from('guests')
        .update({ set_name: updates.setName.trim() })
        .eq('set_id', setId)
        .eq('agency_id', profile.agency_id);
    }

    revalidatePath('/dashboard/pipeline');
    revalidatePath('/dashboard');
    return { success: true, data: data as LeadSet };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to update set' };
  }
}

/**
 * Delete a Lead Set (Group)
 */
export async function deleteLeadSetAction(
  setId: string,
  deleteLeadsAlso: boolean = false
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

  try {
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

    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to delete set' };
  }
}

/**
 * Bulk Import Guests (CSV/Excel) into a specific Set
 */
export async function bulkImportGuestsAction(
  guestsList: Partial<Guest>[],
  setInfo?: { setId?: string; setName?: string; setNumber?: number }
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

  const rows = guestsList.map((g) => {
    const rawNotes = g.notes || '';
    const serializedNotes = injectLinkedinMeta(rawNotes, g.linkedin_status || 'new', g.linkedin_touches || []);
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

  const cleanData: Guest[] = (data || []).map((g: any) => {
    const meta = extractLinkedinMeta(g);
    return {
      ...g,
      linkedin_status: meta.linkedin_status,
      linkedin_touches: meta.linkedin_touches,
      notes: meta.cleanNotes,
    };
  });

  revalidatePath('/dashboard/pipeline');
  return {
    success: true,
    count: cleanData.length,
    data: cleanData,
    updatedSetTime: updatedSetTime || undefined,
  };
}

/**
 * Consolidated Pipeline Initial Data Fetcher
 * Avoids 4 separate auth.getUser() + getOrCreateProfile() DB queries by resolving user & agency ONCE,
 * then running guests, lead_sets, and editors queries in parallel.
 */
export async function getPipelineInitialDataAction(): Promise<{
  guests: Guest[];
  sets: LeadSet[];
  profile: Profile | null;
  editors: { id: string; name: string }[];
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { guests: [], sets: [], profile: null, editors: [] };
  }

  const profile = await getOrCreateProfile(supabase, user);
  if (!profile?.agency_id) {
    return { guests: [], sets: [], profile, editors: [] };
  }

  const agencyId = profile.agency_id;
  const isEditorRole = profile.role === 'editor' || profile.role === 'manager' || profile.role === 'client';

  // Build guests query
  let guestsQuery = supabase
    .from('guests')
    .select('*')
    .eq('agency_id', agencyId);

  if (isEditorRole) {
    guestsQuery = guestsQuery.eq('outreach_channel', 'sample');
  }

  guestsQuery = guestsQuery
    .order('created_at', { ascending: false })
    .order('id', { ascending: true });

  // Build sets query
  const setsQuery = supabase
    .from('lead_sets')
    .select('*')
    .eq('agency_id', agencyId)
    .order('set_number', { ascending: false });

  // Build editors query
  const editorsQuery = supabase
    .from('profiles')
    .select('id, full_name, role')
    .eq('agency_id', agencyId)
    .order('full_name', { ascending: true });

  // Execute all 3 data queries simultaneously
  const [guestsRes, setsRes, editorsRes] = await Promise.all([
    guestsQuery,
    setsQuery,
    editorsQuery,
  ]);

  const rawGuests = guestsRes.data || [];
  const guests: Guest[] = rawGuests.map((g: any) => {
    const meta = extractLinkedinMeta(g);
    return {
      ...g,
      linkedin_status: meta.linkedin_status,
      linkedin_touches: meta.linkedin_touches,
      notes: meta.cleanNotes,
      touches: Array.isArray(g.touches) ? g.touches : [],
    };
  });

  const sets: LeadSet[] = (setsRes.data || []) as LeadSet[];

  const editors = (editorsRes.data || []).map((p: any) => ({
    id: p.id,
    name: p.full_name || 'Unnamed Editor',
  }));

  return { guests, sets, profile, editors };
}

/**
 * Get current user profile and role
 */
export async function getCurrentUserProfileAction(): Promise<Profile | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  return await getOrCreateProfile(supabase, user);
}

/**
 * Get all editors / team members for assignment
 */
export async function getAgencyEditorsAction(): Promise<{ id: string; name: string; email?: string }[]> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const profile = await getOrCreateProfile(supabase, user);
  if (!profile?.agency_id) return [];

  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, role')
    .eq('agency_id', profile.agency_id)
    .order('full_name', { ascending: true });

  if (error || !data) return [];

  return data.map((p: any) => ({
    id: p.id,
    name: p.full_name || 'Unnamed Editor',
  }));
}
