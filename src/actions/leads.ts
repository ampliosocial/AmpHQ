'use server';

import { createClient } from '@/lib/supabase/server';
import { Guest } from '@/types/crm';
import { revalidatePath } from 'next/cache';
import { getOrCreateProfile } from '@/lib/profiles';
import { extractGuestMetadata, injectGuestMetadata, extractLeadSetMetadata } from '@/lib/metadataSerializer';
import { touchLeadSetUpdated } from './sets';

/**
 * Fetch all guests for the active user's agency
 */
export async function getGuestsAction(pipelineType: 'lead' | 'yt_sorting' | 'client_lead' = 'lead'): Promise<Guest[]> {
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
    const itemPipelineType = meta.pipeline_type || 'lead';
    const fallbackClientStatus = itemPipelineType === 'client_lead' ? 'active' : undefined;

    return {
      ...(g as unknown as Guest),
      pipeline_type: itemPipelineType as 'lead' | 'yt_sorting' | 'client_lead',
      potential: meta.potential as 'unmapped' | 'good' | 'special_case' | 'bad' | undefined,
      client_status: (meta.client_status || (g.client_status as string) || fallbackClientStatus) as 'active' | 'onboarding' | 'pending_payment' | 'paused' | 'churned' | undefined,
      client_services: meta.client_services || (g.client_services as { podcast?: number; long_form?: number; short_form?: number; thumbnails?: number }),
      package_amount: meta.package_amount || (g.package_amount as string) || '',
      yt_classification: meta.yt_classification,
      linkedin_status: meta.linkedin_status as 'new' | 'sent' | 'in-talk' | 'meeting' | 'converted' | 'rejected' | undefined,
      linkedin_touches: meta.linkedin_touches,
      raw_data: meta.raw_data,
      mail_body: meta.mail_body || '',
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
  pipelineType: 'lead' | 'yt_sorting' | 'client_lead' = 'lead'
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
      guestData.raw_data,
      guestData.yt_classification,
      guestData.client_status,
      guestData.client_services,
      guestData.package_amount,
      undefined,
      undefined,
      guestData.mail_body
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
      client_status: meta.client_status || guestData.client_status || 'active',
      client_services: meta.client_services || guestData.client_services,
      package_amount: meta.package_amount || guestData.package_amount || '',
      yt_classification: meta.yt_classification,
      linkedin_status: meta.linkedin_status,
      linkedin_touches: meta.linkedin_touches,
      raw_data: meta.raw_data,
      mail_body: meta.mail_body || guestData.mail_body || '',
      notes: meta.cleanNotes,
    };

    revalidatePath('/pipeline');
    revalidatePath('/yt-sorting');
    revalidatePath('/clients/leads');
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

  revalidatePath('/pipeline');
  revalidatePath('/yt-sorting');
  return { success: true, data };
}

/**
 * Update a Guest (Direct update for all agency users)
 */
export async function updateGuestAction(
  guestId: string,
  updatedFields: Partial<Guest>,
  /** skipRevalidate: the caller updates its own state; reloading the page would block its next Server Action. */
  options?: { skipRevalidate?: boolean }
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

  // Set-level Access Control check
  if (currentGuest.set_id) {
    const { data: setRow } = await supabase
      .from('lead_sets')
      .select('*')
      .eq('id', currentGuest.set_id)
      .eq('agency_id', profile.agency_id)
      .maybeSingle();

    if (setRow) {
      const setMeta = extractLeadSetMetadata(setRow);
      const isOwner =
        profile.role === 'super_admin' ||
        (setRow.created_by && setRow.created_by === user.id) ||
        (!setRow.created_by && setMeta.cleanCreatorName && profile.full_name && setMeta.cleanCreatorName.toLowerCase() === profile.full_name.toLowerCase());
      const hasAccess = isOwner || setMeta.allowed_user_ids.includes(user.id);

      if (!hasAccess) {
        return {
          success: false,
          error: 'Permission denied: You do not have edit access to this Set.',
        };
      }
    }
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
  const newClientStatus =
    updatedFields.client_status !== undefined ? updatedFields.client_status : currentMeta.client_status;
  const newClientServices =
    updatedFields.client_services !== undefined ? updatedFields.client_services : currentMeta.client_services;
  const newPackageAmount =
    updatedFields.package_amount !== undefined ? updatedFields.package_amount : currentMeta.package_amount;
  const newYtClassification =
    updatedFields.yt_classification !== undefined ? updatedFields.yt_classification : currentMeta.yt_classification;
  const newRawData =
    updatedFields.raw_data !== undefined ? updatedFields.raw_data : currentMeta.raw_data;
  const newMailBody =
    updatedFields.mail_body !== undefined ? updatedFields.mail_body : currentMeta.mail_body;
  const rawNotes =
    updatedFields.notes !== undefined ? updatedFields.notes : currentMeta.cleanNotes;

  const serializedNotes = injectGuestMetadata(
    rawNotes,
    newLinkedinStatus,
    newLinkedinTouches,
    newPipelineType,
    newPotential,
    newRawData,
    newYtClassification,
    newClientStatus,
    newClientServices,
    newPackageAmount,
    undefined,
    undefined,
    newMailBody
  );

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
  delete safePayload.client_status;
  delete safePayload.client_services;
  delete safePayload.package_amount;
  delete safePayload.yt_classification;
  delete safePayload.raw_data;
  delete safePayload.mail_body;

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
    client_status: resultMeta.client_status || newClientStatus || 'active',
    client_services: resultMeta.client_services || newClientServices,
    package_amount: resultMeta.package_amount || newPackageAmount || '',
    yt_classification: resultMeta.yt_classification,
    linkedin_status: resultMeta.linkedin_status,
    linkedin_touches: resultMeta.linkedin_touches,
    raw_data: resultMeta.raw_data,
    mail_body: resultMeta.mail_body || newMailBody || '',
    notes: resultMeta.cleanNotes,
  };

  if (!options?.skipRevalidate) {
    revalidatePath('/pipeline');
    revalidatePath('/yt-sorting');
    revalidatePath('/clients/leads');
    revalidatePath('/editors');
    revalidatePath('/dashboard');
  }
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
      .select('id, status, set_id')
      .eq('id', guestId)
      .eq('agency_id', profile.agency_id)
      .maybeSingle();

    if (!targetGuest) {
      return { success: false, error: 'Lead not found' };
    }

    // Set-level Access Control check
    if (targetGuest.set_id) {
      const { data: setRow } = await supabase
        .from('lead_sets')
        .select('*')
        .eq('id', targetGuest.set_id)
        .eq('agency_id', profile.agency_id)
        .maybeSingle();

      if (setRow) {
        const setMeta = extractLeadSetMetadata(setRow);
        const isOwner =
          (setRow.created_by && setRow.created_by === user.id) ||
          (!setRow.created_by && setMeta.cleanCreatorName && profile.full_name && setMeta.cleanCreatorName.toLowerCase() === profile.full_name.toLowerCase()) ||
          (!setRow.created_by && !setMeta.cleanCreatorName && profile.role === 'agency_owner');
        const hasAccess = isOwner || setMeta.allowed_user_ids.includes(user.id);

        if (!hasAccess) {
          return {
            success: false,
            error: 'Permission denied: You do not have permission to delete leads in this Set.',
          };
        }
      }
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

    revalidatePath('/pipeline');
    revalidatePath('/yt-sorting');
    revalidatePath('/editors');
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

    revalidatePath('/pipeline');
    revalidatePath('/yt-sorting');
    revalidatePath('/editors');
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
    updatedFields.yt_classification !== undefined ||
    updatedFields.raw_data !== undefined ||
    updatedFields.mail_body !== undefined ||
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
      const newYtClassification =
        updatedFields.yt_classification !== undefined ? updatedFields.yt_classification : currentMeta.yt_classification;
      const newRawData =
        updatedFields.raw_data !== undefined ? updatedFields.raw_data : currentMeta.raw_data;
      const newMailBody =
        updatedFields.mail_body !== undefined ? updatedFields.mail_body : currentMeta.mail_body;
      const rawNotes =
        updatedFields.notes !== undefined ? updatedFields.notes : currentMeta.cleanNotes;

      const serializedNotes = injectGuestMetadata(
        rawNotes,
        newLinkedinStatus,
        newLinkedinTouches,
        newPipelineType,
        newPotential,
        newRawData,
        newYtClassification,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        newMailBody
      );

      const safePayload: Record<string, unknown> = {
        ...updatedFields,
        notes: serializedNotes,
        updated_at: new Date().toISOString(),
      };
      delete safePayload.linkedin_status;
      delete safePayload.linkedin_touches;
      delete safePayload.pipeline_type;
      delete safePayload.potential;
      delete safePayload.yt_classification;
      delete safePayload.raw_data;
      delete safePayload.mail_body;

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
    delete safePayload.yt_classification;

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

  revalidatePath('/pipeline');
  revalidatePath('/yt-sorting');
  revalidatePath('/editors');
  revalidatePath('/dashboard');
  return { success: true };
}

/**
 * Bulk Import Guests (CSV/Excel) into a specific Set
 */
export async function bulkImportGuestsAction(
  guestsList: Partial<Guest>[],
  setInfo?: { setId?: string; setName?: string; setNumber?: number },
  pipelineType: 'lead' | 'yt_sorting' | 'client_lead' = 'lead',
  /** skipRevalidate: the caller updates its own state; reloading the page would block its next Server Action. */
  options?: { skipRevalidate?: boolean }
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
    const itemClientStatus = itemPipelineType === 'client_lead' ? (g.client_status || 'active') : g.client_status;
    const serializedNotes = injectGuestMetadata(
      rawNotes,
      g.linkedin_status || 'new',
      g.linkedin_touches || [],
      itemPipelineType,
      g.potential || 'unmapped',
      g.raw_data,
      g.yt_classification,
      itemClientStatus,
      g.client_services,
      g.package_amount,
      undefined,
      undefined,
      g.mail_body
    );
    const baseTime = Date.now();
    return {
      agency_id: profile.agency_id,
      set_id: setInfo?.setId || g.set_id || null,
      set_name: setInfo?.setName || g.set_name || '',
      set_number: setInfo?.setNumber ?? g.set_number ?? null,
      name: g.name ? String(g.name).trim() : '',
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
      pipeline_type: meta.pipeline_type as 'lead' | 'yt_sorting' | 'client_lead',
      potential: meta.potential as 'unmapped' | 'good' | 'special_case' | 'bad' | undefined,
      yt_classification: meta.yt_classification,
      linkedin_status: meta.linkedin_status as 'new' | 'sent' | 'in-talk' | 'meeting' | 'converted' | 'rejected' | undefined,
      linkedin_touches: meta.linkedin_touches,
      raw_data: meta.raw_data,
      notes: meta.cleanNotes,
    };
  });

  if (!options?.skipRevalidate) {
    revalidatePath('/pipeline');
    revalidatePath('/yt-sorting');
    revalidatePath('/clients/leads');
    revalidatePath('/clients/users');
    revalidatePath('/dashboard');
  }
  return {
    success: true,
    count: cleanData.length,
    data: cleanData,
    updatedSetTime: updatedSetTime || undefined,
  };
}

/**
 * Restore exact original potentials from CSV mapping
 */
export async function restoreLeadsFromMappingCsvAction(
  csvContent: string
): Promise<{ success: boolean; restoredCount: number; error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { success: false, restoredCount: 0, error: 'Unauthorized' };

  const profile = await getOrCreateProfile(supabase, user);
  if (!profile?.agency_id) return { success: false, restoredCount: 0, error: 'No agency found' };

  const lines = csvContent.trim().split('\n');
  if (lines.length <= 1) return { success: false, restoredCount: 0, error: 'No data rows in CSV' };

  const mapping = new Map<string, string>();

  // Parse CSV rows: "Company","Website","YouTube","LinkedIn","Potential"
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    // Simple CSV parse with quotes
    const cols = line.match(/(?:^|,)("(?:[^"]|"")*"|[^,]*)/g)?.map((col) => {
      let clean = col.replace(/^,/, '').trim();
      if (clean.startsWith('"') && clean.endsWith('"')) {
        clean = clean.substring(1, clean.length - 1).replace(/""/g, '"');
      }
      return clean;
    }) || [];

    const company = cols[0]?.trim();
    const potentialRaw = (cols[4] || cols[cols.length - 1])?.trim().toLowerCase();

    let potential = 'unmapped';
    if (potentialRaw === 'good') potential = 'good';
    else if (potentialRaw === 'bad') potential = 'bad';
    else if (potentialRaw === 'special_case' || potentialRaw === 'special case') potential = 'special_case';
    else if (potentialRaw === 'unmapped') potential = 'unmapped';

    if (company) {
      mapping.set(company.toLowerCase(), potential);
    }
  }

  const { data: guests, error } = await supabase
    .from('guests')
    .select('id, company, name, notes')
    .eq('agency_id', profile.agency_id);

  if (error || !guests) return { success: false, restoredCount: 0, error: error?.message || 'Failed to fetch' };

  let restoredCount = 0;
  for (const g of guests) {
    const compKey = (g.company || g.name || '').trim().toLowerCase();
    const matchedPotential = mapping.get(compKey);

    if (matchedPotential !== undefined) {
      const meta = extractGuestMetadata(g);
      const serializedNotes = injectGuestMetadata(
        meta.cleanNotes,
        meta.linkedin_status,
        meta.linkedin_touches,
        meta.pipeline_type,
        matchedPotential,
        meta.raw_data,
        meta.yt_classification
      );
      await supabase
        .from('guests')
        .update({ notes: serializedNotes, updated_at: new Date().toISOString() })
        .eq('id', g.id);
      restoredCount++;
    }
  }

  revalidatePath('/yt-sorting');
  revalidatePath('/dashboard');
  return { success: true, restoredCount };
}
