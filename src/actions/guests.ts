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
    const { data: profile } = await supabase
      .from('profiles')
      .select('id, agency_id, full_name, role, assigned_channels, can_direct_publish, created_at, updated_at')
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
      .select('id, agency_id, full_name, role, assigned_channels, can_direct_publish, created_at, updated_at')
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

// Helpers for serializing/deserializing Guest metadata (LinkedIn, pipeline_type, potential, raw_data) transparently
function extractGuestMetadata(row: any): {
  linkedin_status: string;
  linkedin_touches: string[];
  pipeline_type: 'lead' | 'yt_sorting' | string;
  potential: 'good' | 'special_case' | 'bad' | string;
  raw_data?: Record<string, string>;
  cleanNotes: string;
} {
  let linkedin_status = row.linkedin_status || 'new';
  let linkedin_touches = Array.isArray(row.linkedin_touches) ? row.linkedin_touches : [];
  let pipeline_type = row.pipeline_type || 'lead';
  let potential = row.potential || 'unmapped';
  let raw_data = row.raw_data;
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
        if (meta.pipeline_type && !row.pipeline_type) {
          pipeline_type = meta.pipeline_type;
        }
        if (meta.potential && !row.potential) {
          potential = meta.potential;
        }
        if (meta.raw_data && !row.raw_data) {
          raw_data = meta.raw_data;
        }
        cleanNotes = cleanNotes.replace(/<!--__GR_META__:[\s\S]*?-->\n?/, '');
      }
    } catch {
      // Fallback
    }
  }

  return { linkedin_status, linkedin_touches, pipeline_type, potential, raw_data, cleanNotes };
}

function injectGuestMetadata(
  notes: string | undefined,
  currentLinkedinStatus: string | undefined,
  currentLinkedinTouches: string[] | undefined,
  currentPipelineType: string | undefined,
  currentPotential: string | undefined,
  currentRawData: Record<string, string> | undefined
): string {
  let baseNotes = notes || '';
  let meta: {
    linkedin_status?: string;
    linkedin_touches?: string[];
    pipeline_type?: string;
    potential?: string;
    raw_data?: Record<string, string>;
  } = {};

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
  if (currentPipelineType !== undefined) {
    meta.pipeline_type = currentPipelineType;
  }
  if (currentPotential !== undefined) {
    meta.potential = currentPotential;
  }
  if (currentRawData !== undefined) {
    meta.raw_data = currentRawData;
  }

  const metaString = `<!--__GR_META__:${JSON.stringify(meta)}-->\n`;
  return `${metaString}${baseNotes}`;
}

// Helpers for serializing/deserializing LeadSet metadata transparently
function extractLeadSetMetadata(row: any): {
  pipeline_type: 'lead' | 'yt_sorting' | string;
  cleanCreatorName: string;
} {
  let pipeline_type = row.pipeline_type || 'lead';
  let cleanCreatorName = row.creator_name || '';

  if (cleanCreatorName && cleanCreatorName.includes('<!--__GR_SET_META__:')) {
    try {
      const match = cleanCreatorName.match(/<!--__GR_SET_META__:([\s\S]*?)-->/);
      if (match && match[1]) {
        const meta = JSON.parse(match[1]);
        if (meta.pipeline_type && !row.pipeline_type) {
          pipeline_type = meta.pipeline_type;
        }
        cleanCreatorName = cleanCreatorName.replace(/<!--__GR_SET_META__:[\s\S]*?-->\n?/, '').trim();
      }
    } catch {
      // Fallback
    }
  }

  return { pipeline_type, cleanCreatorName };
}

function injectLeadSetMetadata(creatorName: string | undefined, currentPipelineType: string | undefined): string {
  let baseCreator = (creatorName || '').trim();
  let meta: { pipeline_type?: string } = {};

  if (baseCreator.includes('<!--__GR_SET_META__:')) {
    try {
      const match = baseCreator.match(/<!--__GR_SET_META__:([\s\S]*?)-->/);
      if (match && match[1]) {
        meta = JSON.parse(match[1]);
        baseCreator = baseCreator.replace(/<!--__GR_SET_META__:[\s\S]*?-->\n?/, '').trim();
      }
    } catch {
      // Ignore
    }
  }

  if (currentPipelineType !== undefined) {
    meta.pipeline_type = currentPipelineType;
  }

  const metaString = `<!--__GR_SET_META__:${JSON.stringify(meta)}-->`;
  return `${metaString} ${baseCreator}`.trim();
}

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

  const allGuests: Guest[] = (data || []).map((g: any) => {
    const meta = extractGuestMetadata(g);
    return {
      ...g,
      pipeline_type: meta.pipeline_type,
      potential: meta.potential,
      linkedin_status: meta.linkedin_status,
      linkedin_touches: meta.linkedin_touches,
      notes: meta.cleanNotes,
      touches: Array.isArray(g.touches) ? g.touches : [],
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
  const safePayload: Record<string, any> = {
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

  // If updating linkedin fields, pipeline_type, potential, or notes, update with metadata preservation for each guest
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

      const safePayload: Record<string, any> = {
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
    const safePayload: Record<string, any> = {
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
 * Fetch all Lead Sets for the agency
 */
export async function getLeadSetsAction(pipelineType: 'lead' | 'yt_sorting' = 'lead'): Promise<LeadSet[]> {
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

    const allSets: LeadSet[] = (sets || []).map((s: any) => {
      const meta = extractLeadSetMetadata(s);
      return {
        ...s,
        pipeline_type: meta.pipeline_type,
        creator_name: meta.cleanCreatorName,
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
  pipelineType: 'lead' | 'yt_sorting' = 'lead'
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
      // Determine next set number scoped to agency
      const { data: latestSet } = await supabase
        .from('lead_sets')
        .select('set_number')
        .eq('agency_id', profile.agency_id)
        .order('set_number', { ascending: false })
        .limit(1)
        .maybeSingle();
      nextSetNumber = (latestSet?.set_number || 0) + 1;
    }

    const rawCreatorName = creatorNameInput?.trim() || profile.full_name || user.email?.split('@')[0] || 'Admin';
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

    if (error) {
      return { success: false, error: error.message };
    }

    const meta = extractLeadSetMetadata(data);
    const cleanSet: LeadSet = {
      ...data,
      pipeline_type: meta.pipeline_type,
      creator_name: meta.cleanCreatorName,
    };

    revalidatePath('/dashboard/pipeline');
    revalidatePath('/dashboard/yt-sorting');
    return { success: true, data: cleanSet };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to create set' };
  }
}

/**
 * Update a Lead Set (Rename, change creator, etc.)
 */
export async function updateLeadSetAction(
  setId: string,
  updates: { setName?: string; creatorName?: string; pipelineType?: 'lead' | 'yt_sorting' }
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

    const currentMeta = extractLeadSetMetadata(currentSet || {});
    const newPipelineType = updates.pipelineType !== undefined ? updates.pipelineType : currentMeta.pipeline_type;
    const rawCreatorName = updates.creatorName !== undefined ? updates.creatorName.trim() : currentMeta.cleanCreatorName;
    const serializedCreatorName = injectLeadSetMetadata(rawCreatorName, newPipelineType);

    const updatePayload: Record<string, any> = {
      updated_at: new Date().toISOString(),
      creator_name: serializedCreatorName,
    };

    if (updates.setName !== undefined) {
      updatePayload.set_name = updates.setName.trim();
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

    const meta = extractLeadSetMetadata(data);
    const cleanSet: LeadSet = {
      ...data,
      pipeline_type: meta.pipeline_type,
      creator_name: meta.cleanCreatorName,
    };

    revalidatePath('/dashboard/pipeline');
    revalidatePath('/dashboard/yt-sorting');
    revalidatePath('/dashboard');
    return { success: true, data: cleanSet };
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

    revalidatePath('/dashboard/pipeline');
    revalidatePath('/dashboard/yt-sorting');
    revalidatePath('/dashboard');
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
      // Stagger created_at so first row in CSV has the highest timestamp and preserves top-to-bottom order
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

  const cleanData: Guest[] = (data || []).map((g: any) => {
    const meta = extractGuestMetadata(g);
    return {
      ...g,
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
 * Consolidated Pipeline Initial Data Fetcher
 * Avoids 4 separate auth.getUser() + getOrCreateProfile() DB queries by resolving user & agency ONCE,
 * then running guests, lead_sets, and editors queries in parallel with pipeline_type isolation.
 */
export async function getPipelineInitialDataAction(
  preloadedProfile?: Profile | null,
  pipelineType: 'lead' | 'yt_sorting' = 'lead'
): Promise<{
  guests: Guest[];
  sets: LeadSet[];
  profile: Profile | null;
  editors: { id: string; name: string }[];
}> {
  const supabase = await createClient();

  let profile = preloadedProfile;
  if (!profile) {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { guests: [], sets: [], profile: null, editors: [] };
    }
    profile = await getOrCreateProfile(supabase, user);
  }

  if (!profile?.agency_id) {
    return { guests: [], sets: [], profile: profile || null, editors: [] };
  }

  const agencyId = profile.agency_id;
  const isEditorRole = profile.role === 'editor' || profile.role === 'manager' || profile.role === 'client';

  // Build guests query
  let guestsQuery = supabase
    .from('guests')
    .select('id, agency_id, set_id, set_name, set_number, name, company, website, youtube, linkedin, email, episode, episode_link, confidence, icp_tier, outreach_channel, role, status, touches, notes, created_by, created_at, updated_at')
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
    .select('id, agency_id, set_name, set_number, created_by, creator_name, created_at, updated_at')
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
  const allGuests: Guest[] = rawGuests.map((g: any) => {
    const meta = extractGuestMetadata(g);
    return {
      ...g,
      pipeline_type: meta.pipeline_type,
      potential: meta.potential,
      linkedin_status: meta.linkedin_status,
      linkedin_touches: meta.linkedin_touches,
      notes: meta.cleanNotes,
      touches: Array.isArray(g.touches) ? g.touches : [],
    };
  });

  const guests = allGuests.filter((g) => (g.pipeline_type || 'lead') === pipelineType);

  const rawSets = (setsRes.data || []) as any[];
  const allSets: LeadSet[] = rawSets.map((s: any) => {
    const meta = extractLeadSetMetadata(s);
    return {
      ...s,
      pipeline_type: meta.pipeline_type,
      creator_name: meta.cleanCreatorName,
    };
  });

  const sets = allSets.filter((s) => (s.pipeline_type || 'lead') === pipelineType);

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
