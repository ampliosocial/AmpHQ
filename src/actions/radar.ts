'use server';

/**
 * YouTube Radar: channels uploaded from the Feelz Bot Radar export, shared with the whole team.
 *
 * The table has no database rules for the browser, so every action here first checks who is calling
 * (signed in, staff, their own agency) and then uses the service key. Nothing here reloads the page:
 * the screen updates itself, which keeps database traffic low.
 */

import { getSessionContext } from '@/lib/supabase/session';
import { getAdminClient, isUuid, PORTAL_STAFF_ROLES, type AdminClient } from '@/lib/portalAccess';
import { safeUrl } from '@/lib/radar/parse';
import {
  isRadarLane,
  RADAR_COLUMNS,
  RADAR_LANES,
  type RadarChannel,
  type RadarExtra,
  type RadarInput,
  type RadarLane,
} from '@/lib/radar/shared';
import { createLeadSetAction, updateLeadSetAction } from '@/actions/sets';
import { extractLeadSetMetadata } from '@/lib/metadataSerializer';
import { bulkImportGuestsAction } from '@/actions/leads';
import type { Guest, YtClassificationResult, YtVerdict } from '@/types/crm';

type Fail = { success: false; error: string };
const fail = (err: unknown): Fail => ({ success: false, error: (err as Error)?.message || 'Something went wrong.' });

/** Postgres "relation does not exist", or PostgREST's "not in the schema cache". */
const isMissingTable = (e: { code?: string } | null) => Boolean(e && (e.code === '42P01' || e.code === 'PGRST205'));

const SETUP_NOTE = 'Run supabase/radar_channels.sql in Supabase (SQL Editor) to switch on YouTube Radar.';
/** Ids or rows per call: the browser sends bigger jobs in pieces, so each request stays short. */
const MAX_PER_CALL = 200;
/** Supabase returns at most 1,000 rows per request, so lists are read in pages up to this many. */
const LIST_LIMIT = 5000;
const PAGE = 1000;

async function requireStaff(): Promise<{ admin: AdminClient; agencyId: string; userId: string }> {
  const { user, profile } = await getSessionContext();
  if (!user) throw new Error('Unauthorized');
  if (!profile?.agency_id) throw new Error('No agency found');
  if (!PORTAL_STAFF_ROLES.includes(String(profile.role || ''))) throw new Error('Permission denied.');
  const admin = getAdminClient();
  if (!admin) throw new Error('The server key is not set up.');
  return { admin, agencyId: profile.agency_id, userId: user.id };
}

const clip = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const int = (v: unknown) => {
  const x = n(v);
  return x === null ? null : Math.round(x);
};

/* ── Read ─────────────────────────────────────────────────────────────────── */

/** Every channel in one list, best score first, read 1,000 at a time. */
async function readLane(admin: AdminClient, agencyId: string, lane: RadarLane, columns: string) {
  const rows: unknown[] = [];
  for (let from = 0; from < LIST_LIMIT; from += PAGE) {
    const { data, error } = await admin
      .from('radar_channels')
      .select(columns)
      .eq('agency_id', agencyId)
      .eq('lane', lane)
      .order('score', { ascending: false, nullsFirst: false })
      .order('name', { ascending: true })
      .order('id', { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) return { data: null, error };
    rows.push(...(data || []));
    if (!data || data.length < PAGE) break;
  }
  return { data: rows, error: null };
}

export interface RadarData {
  ready: boolean;
  note?: string;
  counts: Record<RadarLane, number>;
  channels: RadarChannel[];
}

const ZERO_COUNTS = Object.fromEntries(RADAR_LANES.map(([k]) => [k, 0])) as Record<RadarLane, number>;

/** The counts for every list and the channels in one list (best score first). */
export async function getRadarDataAction(lane: string): Promise<({ success: true } & RadarData) | Fail> {
  try {
    if (!isRadarLane(lane)) return { success: false, error: 'Unknown list.' };
    const { admin, agencyId } = await requireStaff();
    const countOf = (k: RadarLane) =>
      admin.from('radar_channels').select('id', { count: 'exact', head: true }).eq('agency_id', agencyId).eq('lane', k);
    const [list, ...counts] = await Promise.all([readLane(admin, agencyId, lane, RADAR_COLUMNS), ...RADAR_LANES.map(([k]) => countOf(k))]);
    if (isMissingTable(list.error)) return { success: true, ready: false, note: SETUP_NOTE, counts: ZERO_COUNTS, channels: [] };
    if (list.error) return { success: false, error: list.error.message };
    const c = { ...ZERO_COUNTS };
    RADAR_LANES.forEach(([k], i) => {
      c[k] = counts[i]?.count ?? 0;
    });
    return { success: true, ready: true, counts: c, channels: (list.data || []) as RadarChannel[] };
  } catch (err) {
    return fail(err);
  }
}

/** The long text for one channel, shown under the table when its row is opened. */
export async function getRadarDetailAction(id: string): Promise<{ success: true; extra: RadarExtra } | Fail> {
  try {
    if (!isUuid(id)) return { success: false, error: 'Unknown channel.' };
    const { admin, agencyId } = await requireStaff();
    const { data, error } = await admin.from('radar_channels').select('extra').eq('agency_id', agencyId).eq('id', id).maybeSingle();
    if (error) return { success: false, error: error.message };
    return { success: true, extra: (data?.extra || {}) as RadarExtra };
  } catch (err) {
    return fail(err);
  }
}

/** Every channel in one list with all its details, for the Excel export. */
export async function getRadarExportAction(
  lane: string
): Promise<{ success: true; rows: (RadarChannel & { extra: RadarExtra })[] } | Fail> {
  try {
    if (!isRadarLane(lane)) return { success: false, error: 'Unknown list.' };
    const { admin, agencyId } = await requireStaff();
    const { data, error } = await readLane(admin, agencyId, lane, `${RADAR_COLUMNS}, extra`);
    if (error) return { success: false, error: error.message };
    return { success: true, rows: (data || []) as (RadarChannel & { extra: RadarExtra })[] };
  } catch (err) {
    return fail(err);
  }
}

/* ── Upload ───────────────────────────────────────────────────────────────── */

/** Checks every field again on the server: the browser's copy is never trusted. */
function cleanInput(c: RadarInput) {
  const url = safeUrl(c.url);
  const key = clip(c.channel_key, 400).toLowerCase();
  if (!url || !key || !clip(c.name, 300).trim()) return null;
  const e = (c.extra || {}) as RadarExtra;
  return {
    channel_key: key,
    name: clip(c.name, 300).trim(),
    company: clip(c.company, 300),
    kind: ['company', 'creator', 'professional', 'unclear'].includes(c.kind) ? c.kind : 'unclear',
    tier: ['A', 'B', 'C'].includes(c.tier) ? c.tier : '',
    score: int(c.score),
    format: clip(c.format, 60),
    country: clip(c.country, 10),
    subscribers: int(c.subscribers),
    total_videos: int(c.total_videos),
    long_n: int(c.long_n),
    shorts_n: int(c.shorts_n),
    median_minutes: n(c.median_minutes),
    rhythm: clip(c.rhythm, 40),
    last_upload: clip(c.last_upload, 30),
    latest_days: int(c.latest_days),
    url,
    website: safeUrl(c.website),
    linkedin: safeUrl(c.linkedin),
    email: /^[^\s@<>()"',;:]+@[^\s@<>()"',;:]+\.[a-z]{2,}$/i.test(c.email || '') ? clip(c.email, 200) : '',
    extra: {
      shorts_share: clip(e.shorts_share, 10),
      last_upload_date: clip(e.last_upload_date, 20),
      latest_title: clip(e.latest_title, 300),
      latest_url: safeUrl(e.latest_url),
      why_it_fits: clip(e.why_it_fits, 2000),
      watch_out: clip(e.watch_out, 2000),
      about: clip(e.about, 2000),
      found_by: clip(e.found_by, 300),
      first_found: clip(e.first_found, 20),
    },
  };
}

/**
 * Saves one batch of uploaded channels into a list. A channel already uploaded is updated in place;
 * one that was already added to a set keeps that, so a re-upload never brings it back for review.
 */
export async function importRadarAction(
  channels: RadarInput[],
  lane: string
): Promise<{ success: true; added: number; updated: number; ignored: number } | Fail> {
  try {
    if (!isRadarLane(lane)) return { success: false, error: 'Unknown list.' };
    if (!Array.isArray(channels) || channels.length > MAX_PER_CALL) return { success: false, error: 'Too many rows in one go.' };
    const { admin, agencyId, userId } = await requireStaff();

    const rows = channels.map(cleanInput).filter((r): r is NonNullable<ReturnType<typeof cleanInput>> => Boolean(r));
    const ignored = channels.length - rows.length;
    if (!rows.length) return { success: true, added: 0, updated: 0, ignored };

    const laneOf = new Map<string, string>();
    for (let i = 0; i < rows.length; i += 50) {
      const { data: existing, error: exErr } = await admin
        .from('radar_channels')
        .select('channel_key, lane')
        .eq('agency_id', agencyId)
        .in('channel_key', rows.slice(i, i + 50).map((r) => r.channel_key));
      if (isMissingTable(exErr)) return { success: false, error: SETUP_NOTE };
      if (exErr) return { success: false, error: exErr.message };
      for (const r of (existing || []) as { channel_key: string; lane: string }[]) laneOf.set(r.channel_key, r.lane);
    }

    const now = new Date().toISOString();
    const keepLane = rows.filter((r) => laneOf.get(r.channel_key) === 'added');
    const setLane = rows.filter((r) => laneOf.get(r.channel_key) !== 'added');
    const base = (r: (typeof rows)[number]) => ({ ...r, agency_id: agencyId, updated_at: now });

    if (setLane.length) {
      const { error } = await admin
        .from('radar_channels')
        .upsert(setLane.map((r) => ({ ...base(r), lane, uploaded_by: userId })), { onConflict: 'agency_id,channel_key' });
      if (error) return { success: false, error: error.message };
    }
    if (keepLane.length) {
      const { error } = await admin.from('radar_channels').upsert(keepLane.map(base), { onConflict: 'agency_id,channel_key' });
      if (error) return { success: false, error: error.message };
    }
    const updated = rows.filter((r) => laneOf.has(r.channel_key)).length;
    return { success: true, added: rows.length - updated, updated, ignored };
  } catch (err) {
    return fail(err);
  }
}

/* ── Add, Skip, Bring back ────────────────────────────────────────────────── */

const VERDICT: Record<string, YtVerdict> = {
  podcast: 'podcast',
  'podcast (mixed)': 'podcast_mixed',
  'webinar series': 'webinar_series',
  'long form': 'long_form',
  'too few videos': 'no_videos',
};

/** A Radar channel as a lead in the Sorting Library, with its Radar numbers kept for the review. */
function toLead(c: RadarChannel & { extra: RadarExtra }): Partial<Guest> {
  const company = c.company || c.name;
  const yt: YtClassificationResult = {
    channelId: '',
    tier: (['A', 'B', 'C'].includes(c.tier) ? c.tier : '') as YtClassificationResult['tier'],
    verdict: VERDICT[(c.format || '').toLowerCase()] || 'other',
    score: c.score ?? 0,
    reasons: c.extra?.why_it_fits || '',
    medianMinutes: c.median_minutes ?? 0,
    pct20MinPlus: 0,
    pct40MinPlus: 0,
    uploadRhythm: c.rhythm || '',
    daysSinceLastUpload: c.latest_days ?? 0,
    uploadsLast30d: 0,
    subscribers: c.subscribers ?? 0,
    totalVideos: c.total_videos ?? undefined,
    longCount: c.long_n ?? undefined,
    shortCount: c.shorts_n ?? undefined,
    country: c.country || undefined,
    sampleTitles: c.extra?.latest_title || undefined,
  };
  const raw: Record<string, string> = {
    Source: 'YouTube Radar',
    'Channel name': c.name,
    'Channel type': c.kind,
    Format: c.format,
    Score: c.score == null ? '' : String(c.score),
    Subscribers: c.subscribers == null ? '' : String(c.subscribers),
    'Upload rhythm': c.rhythm,
    'Last upload': c.last_upload,
    'Latest video': c.extra?.latest_title || '',
    'Latest video link': c.extra?.latest_url || '',
    // Kept short: notes are read on every Sorting page open. The full text stays in YouTube Radar.
    'Why it fits': (c.extra?.why_it_fits || '').slice(0, 300),
    'Watch out': (c.extra?.watch_out || '').slice(0, 300),
  };
  return {
    name: company,
    company,
    website: c.website,
    youtube: c.url,
    linkedin: c.linkedin,
    email: c.email,
    pipeline_type: 'yt_sorting',
    yt_classification: yt,
    raw_data: Object.fromEntries(Object.entries(raw).filter(([, v]) => v)),
  };
}

/** Today's Radar set in the Sorting Library ("Radar · 2 Dec 2026"), made and shared with the team when missing. */
async function todaysSet(admin: AdminClient, agencyId: string, userId: string) {
  const name = `Radar · ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })}`;
  const { data: found } = await admin
    .from('lead_sets')
    .select('id, set_name, set_number, creator_name')
    .eq('agency_id', agencyId)
    .eq('set_name', name)
    .limit(5);
  const existing = (found || []).find((s: Record<string, unknown>) => extractLeadSetMetadata(s).pipeline_type === 'yt_sorting');
  if (existing) return { id: existing.id as string, name, number: existing.set_number as number };

  const made = await createLeadSetAction(name, undefined, undefined, 'yt_sorting');
  if (!made.success || !made.data) throw new Error(made.error || 'Could not make the Radar set.');
  // Everyone on the team can review a Radar set, not just whoever pressed Add first
  const { data: team } = await admin.from('profiles').select('id, role').eq('agency_id', agencyId);
  const others = (team || [])
    .filter((p: { id: string; role?: string }) => p.id !== userId && p.role !== 'client')
    .map((p: { id: string }) => p.id);
  if (others.length) await updateLeadSetAction(made.data.id, { allowedUserIds: others });
  return { id: made.data.id, name, number: made.data.set_number };
}

export async function radarActAction(
  ids: string[],
  what: 'add' | 'skip' | 'restore'
): Promise<{ success: true; done: number; setName?: string; setId?: string } | Fail> {
  try {
    if (!Array.isArray(ids) || !ids.length || ids.length > MAX_PER_CALL || !ids.every(isUuid)) {
      return { success: false, error: 'Nothing to do.' };
    }
    const { admin, agencyId, userId } = await requireStaff();
    const now = new Date().toISOString();

    if (what === 'skip' || what === 'restore') {
      const from = what === 'skip' ? ['review', 'qualified'] : ['skipped'];
      const { data, error } = await admin
        .from('radar_channels')
        .update({ lane: what === 'skip' ? 'skipped' : 'review', updated_at: now })
        .eq('agency_id', agencyId)
        .in('id', ids)
        .in('lane', from)
        .select('id');
      if (error) return { success: false, error: error.message };
      return { success: true, done: (data || []).length };
    }

    if (what !== 'add') return { success: false, error: 'Unknown action.' };
    const set = await todaysSet(admin, agencyId, userId);

    // Which list each one is in now, so a failed add can put it back there
    const { data: before } = await admin.from('radar_channels').select('id, lane').eq('agency_id', agencyId).in('id', ids);
    const wasIn = new Map<string, string>((before || []).map((r: { id: string; lane: string }) => [r.id, r.lane]));

    // Claim the channels first: if two people press Add at once, each channel is added only once
    const { data: claimed, error } = await admin
      .from('radar_channels')
      .update({ lane: 'added', added_set_id: set.id, updated_at: now })
      .eq('agency_id', agencyId)
      .in('id', ids)
      .in('lane', ['review', 'qualified'])
      .select(`${RADAR_COLUMNS}, extra`);
    if (error) return { success: false, error: error.message };
    const chosen = (claimed || []) as (RadarChannel & { extra: RadarExtra })[];
    if (!chosen.length) return { success: true, done: 0, setName: set.name, setId: set.id };

    const imported = await bulkImportGuestsAction(
      chosen.map(toLead),
      { setId: set.id, setName: set.name, setNumber: set.number },
      'yt_sorting',
      { skipRevalidate: true }
    );
    if (!imported.success) {
      // Put each channel back in the list it came from
      for (const lane of ['review', 'qualified'] as const) {
        const back = chosen.filter((c) => wasIn.get(c.id) === lane).map((c) => c.id);
        if (back.length) await admin.from('radar_channels').update({ lane, added_set_id: null }).eq('agency_id', agencyId).in('id', back);
      }
      return { success: false, error: imported.error || 'Could not add the channels.' };
    }
    return { success: true, done: chosen.length, setName: set.name, setId: set.id };
  } catch (err) {
    return fail(err);
  }
}
