'use server';

import { createClient } from '@/lib/supabase/server';
import { Guest, Profile, LeadSet } from '@/types/crm';
import { getOrCreateProfile } from '@/lib/profiles';
import { extractGuestMetadata, extractLeadSetMetadata } from '@/lib/metadataSerializer';

/**
 * Consolidated Pipeline Initial Data Fetcher
 * Avoids multiple sequential DB roundtrips by resolving user & agency ONCE,
 * then querying guests, lead_sets, and team members in parallel.
 */
export async function getPipelineInitialDataAction(
  preloadedProfile?: Profile | null,
  pipelineType: 'lead' | 'yt_sorting' | 'client_lead' = 'lead'
): Promise<{
  guests: Guest[];
  sets: LeadSet[];
  profile: Profile | null;
  editors: { id: string; name: string }[];
}> {
  const t0 = Date.now();
  const supabase = await createClient();
  const tClient = Date.now();

  let profile = preloadedProfile;
  if (!profile) {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        return { guests: [], sets: [], profile: null, editors: [] };
      }
      profile = await getOrCreateProfile(supabase, user);
    } catch (err) {
      console.error('Failed to resolve user/profile in getPipelineInitialDataAction:', err);
      return { guests: [], sets: [], profile: null, editors: [] };
    }
  }
  const tProfile = Date.now();

  if (!profile?.agency_id) {
    return { guests: [], sets: [], profile: profile || null, editors: [] };
  }

  const agencyId = profile.agency_id;
  const isEditorRole = profile.role === 'editor' || profile.role === 'manager' || profile.role === 'client';

  // Build guests query (capped to prevent egress abuse / out of memory)
  let guestsQuery = supabase
    .from('guests')
    .select('id, agency_id, set_id, set_name, set_number, name, company, website, youtube, linkedin, email, episode, episode_link, confidence, icp_tier, outreach_channel, role, status, touches, notes, created_by, created_at, updated_at')
    .eq('agency_id', agencyId);

  if (isEditorRole) {
    guestsQuery = guestsQuery.eq('outreach_channel', 'sample');
  }

  guestsQuery = guestsQuery
    .order('created_at', { ascending: false })
    .order('id', { ascending: true })
    .limit(1000);

  // Build sets query
  const setsQuery = supabase
    .from('lead_sets')
    .select('id, agency_id, set_name, set_number, created_by, creator_name, created_at, updated_at')
    .eq('agency_id', agencyId)
    .order('set_number', { ascending: false });

  // Build editors/team query (exclude clients/merchants)
  const editorsQuery = supabase
    .from('profiles')
    .select('id, full_name, role')
    .eq('agency_id', agencyId)
    .neq('role', 'client')
    .order('full_name', { ascending: true });

  // Execute all 3 data queries simultaneously
  const [guestsRes, setsRes, editorsRes] = await Promise.all([
    guestsQuery.then((r) => { console.log(`⏱️ [DB: guests query finished in ${Date.now() - tProfile}ms (rows: ${r.data?.length || 0})]`); return r; }),
    setsQuery.then((r) => { console.log(`⏱️ [DB: lead_sets query finished in ${Date.now() - tProfile}ms (rows: ${r.data?.length || 0})]`); return r; }),
    editorsQuery.then((r) => { console.log(`⏱️ [DB: profiles/editors query finished in ${Date.now() - tProfile}ms (rows: ${r.data?.length || 0})]`); return r; }),
  ]);
  const tQueries = Date.now();

  const rawGuests = (guestsRes.data || []) as Record<string, unknown>[];
  const allGuests: Guest[] = rawGuests.map((g) => {
    const meta = extractGuestMetadata(g);
    const itemPipelineType = meta.pipeline_type || 'lead';
    // Only default client_status to 'active' for client_lead records, not for general outreach leads
    const fallbackClientStatus = itemPipelineType === 'client_lead' ? 'active' : undefined;

    return {
      ...(g as unknown as Guest),
      pipeline_type: itemPipelineType,
      potential: meta.potential,
      client_status: meta.client_status || (g.client_status as string) || fallbackClientStatus,
      client_services: meta.client_services || (g.client_services as { podcast?: number; long_form?: number; short_form?: number; thumbnails?: number }),
      package_amount: meta.package_amount || (g.package_amount as string) || '',
      yt_classification: meta.yt_classification,
      linkedin_status: meta.linkedin_status,
      linkedin_touches: meta.linkedin_touches,
      raw_data: meta.raw_data,
      notes: meta.cleanNotes,
      touches: Array.isArray(g.touches) ? (g.touches as string[]) : [],
    };
  });

  const guests = allGuests.filter((g) => (g.pipeline_type || 'lead') === pipelineType);

  const rawSets = (setsRes.data || []) as Record<string, unknown>[];
  const allSets: LeadSet[] = rawSets.map((s) => {
    const meta = extractLeadSetMetadata(s);
    return {
      ...(s as unknown as LeadSet),
      pipeline_type: meta.pipeline_type,
      creator_name: meta.cleanCreatorName,
      allowed_user_ids: meta.allowed_user_ids,
    };
  });

  const sets = allSets.filter((s) => (s.pipeline_type || 'lead') === pipelineType);

  const editors = ((editorsRes.data || []) as { id: string; full_name?: string | null }[]).map((p) => ({
    id: p.id,
    name: p.full_name || 'Unnamed Editor',
  }));

  console.log(`⏱️ [getPipelineInitialDataAction (${pipelineType}) Timing Breakdown]:
    - createClient: ${tClient - t0}ms
    - auth/profile resolve: ${tProfile - tClient}ms
    - 3 parallel DB queries: ${tQueries - tProfile}ms
    - Data parsing & mapping: ${Date.now() - tQueries}ms
    - Total: ${Date.now() - t0}ms`);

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
    .neq('role', 'client')
    .order('full_name', { ascending: true });

  if (error || !data) return [];

  return (data as { id: string; full_name?: string | null }[]).map((p) => ({
    id: p.id,
    name: p.full_name || 'Unnamed Editor',
  }));
}
