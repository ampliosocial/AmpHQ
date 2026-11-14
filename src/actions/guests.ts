'use server';

import { createClient } from '@/lib/supabase/server';
import { Guest, Profile, LeadSet } from '@/types/crm';
import { getOrCreateProfile } from '@/lib/profiles';
import { getSessionContext } from '@/lib/supabase/session';
import { extractGuestMetadata, extractLeadSetMetadata } from '@/lib/metadataSerializer';

/**
 * Consolidated Pipeline Initial Data Fetcher
 * Optimized to start all queries in parallel (auth + data) to eliminate waterfalls.
 * Profile resolution and data queries race together, then results are filtered by role.
 */
export async function getPipelineInitialDataAction(
  preloadedProfile?: Profile | null,
  pipelineType: 'lead' | 'yt_sorting' | 'client_lead' = 'lead',
  /** Only load one set's leads (a set id of this pipeline) or 'unassigned'; anything else loads every set. */
  scope?: string
): Promise<{
  guests: Guest[];
  sets: LeadSet[];
  profile: Profile | null;
  editors: { id: string; name: string }[];
}> {
  const t0 = Date.now();
  // Shared per-request sign-in check: the dashboard layout already ran it,
  // so pages get the user, profile and Supabase client without new round trips.
  const session = await getSessionContext();
  const supabase = session.supabase;
  const tClient = Date.now();
  const profile = preloadedProfile ?? session.profile;
  const tProfile = Date.now();

  if (!profile?.agency_id) {
    return { guests: [], sets: [], profile: profile || null, editors: [] };
  }

  const agencyId = profile.agency_id;
  const isEditorRole = profile.role === 'editor' || profile.role === 'manager' || profile.role === 'client';

  // Sets first (a small table). Each set's pipeline type lives in its metadata,
  // so this tells us which sets belong to the page being opened.
  const setsRes = await supabase
    .from('lead_sets')
    .select('id, agency_id, set_name, set_number, created_by, creator_name, created_at, updated_at')
    .eq('agency_id', agencyId)
    .order('set_number', { ascending: false });

  const rawSetRows = (setsRes.data || []) as Record<string, unknown>[];
  const pipelineSetIds = rawSetRows
    .filter((s) => (extractLeadSetMetadata(s).pipeline_type || 'lead') === pipelineType)
    .map((s) => String(s.id));

  // Guests: only rows in this pipeline's sets (or in no set), fetched in pages
  // of 1,000 so large agencies are no longer cut off at the first 1,000 rows.
  // Rows are still checked against their own pipeline type below, as before.
  const GUEST_PAGE = 1000;
  // A scope narrows it to one set of this pipeline (checked against the list, so nothing else can be asked for)
  const setFilter =
    scope === 'unassigned'
      ? 'set_id.is.null'
      : scope && pipelineSetIds.includes(scope)
        ? `set_id.eq.${scope}`
        : pipelineSetIds.length > 0
          ? `set_id.in.(${pipelineSetIds.join(',')}),set_id.is.null`
          : 'set_id.is.null';

  const fetchGuestPage = (from: number, withCount = false) => {
    let q = supabase
      .from('guests')
      .select(
        'id, agency_id, set_id, set_name, set_number, name, company, website, youtube, linkedin, email, episode, episode_link, confidence, icp_tier, outreach_channel, role, status, touches, notes, created_by, created_at, updated_at',
        withCount ? { count: 'exact' } : undefined
      )
      .eq('agency_id', agencyId)
      .or(setFilter);
    if (isEditorRole) {
      q = q.eq('outreach_channel', 'sample');
    }
    return q
      .order('created_at', { ascending: false })
      .order('id', { ascending: true })
      .range(from, from + GUEST_PAGE - 1);
  };

  const guestsQuery = (async () => {
    // First page also returns the total, so the remaining pages load in parallel.
    const first = await fetchGuestPage(0, true);
    if (first.error) return { data: null, error: first.error };
    const rows: Record<string, unknown>[] = [...((first.data || []) as Record<string, unknown>[])];
    const total = first.count ?? rows.length;
    const offsets: number[] = [];
    for (let from = GUEST_PAGE; from < total; from += GUEST_PAGE) offsets.push(from);
    const rest = await Promise.all(offsets.map((from) => fetchGuestPage(from)));
    for (const res of rest) {
      if (res.error) return { data: rows, error: res.error };
      rows.push(...((res.data || []) as Record<string, unknown>[]));
    }
    return { data: rows, error: null };
  })();

  // Build editors/team query (exclude clients/merchants)
  const editorsQuery = supabase
    .from('profiles')
    .select('id, full_name, role')
    .eq('agency_id', agencyId)
    .neq('role', 'client')
    .order('full_name', { ascending: true });

  // Guests and editors load together
  const [guestsRes, editorsRes] = await Promise.all([
    guestsQuery.then((r) => { console.log(`⏱️ [DB: guests query finished in ${Date.now() - tProfile}ms (rows: ${r.data?.length || 0})]`); return r; }),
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
      pipeline_type: itemPipelineType as 'lead' | 'yt_sorting' | 'client_lead',
      potential: meta.potential as 'unmapped' | 'good' | 'special_case' | 'bad' | undefined,
      client_status: (meta.client_status || (g.client_status as string) || fallbackClientStatus) as 'active' | 'onboarding' | 'pending_payment' | 'paused' | 'churned' | undefined,
      client_services: meta.client_services || (g.client_services as { podcast?: number; long_form?: number; short_form?: number; thumbnails?: number }),
      package_amount: meta.package_amount || (g.package_amount as string) || '',
      yt_classification: meta.yt_classification,
      linkedin_status: meta.linkedin_status as 'new' | 'sent' | 'in-talk' | 'meeting' | 'converted' | 'rejected' | undefined,
      linkedin_touches: meta.linkedin_touches,
      raw_data: meta.raw_data,
      notes: meta.cleanNotes,
      touches: Array.isArray(g.touches) ? (g.touches as string[]) : [],
    };
  });

  const guests = allGuests.filter((g) => (g.pipeline_type || 'lead') === pipelineType);

  const allSets: LeadSet[] = rawSetRows.map((s) => {
    const meta = extractLeadSetMetadata(s);
    return {
      ...(s as unknown as LeadSet),
      pipeline_type: meta.pipeline_type as 'lead' | 'yt_sorting' | 'client_lead' | undefined,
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
 * Full rows for one set ('unassigned', or 'all' for every set) of a pipeline.
 * Pages send full data only for the set being opened; this loads another set
 * when the user switches to it, so each page view stays small.
 */
export async function getPipelineSetGuestsAction(
  pipelineType: 'lead' | 'yt_sorting' | 'client_lead',
  setId: string
): Promise<Guest[]> {
  const { guests } = await getPipelineInitialDataAction(undefined, pipelineType, setId === 'all' ? undefined : setId);
  return guests;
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
