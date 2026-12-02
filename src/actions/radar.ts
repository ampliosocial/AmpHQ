'use server';

/**
 * YouTube Radar: channels uploaded from the Feelz Bot Radar export, shared with the whole team.
 *
 * The table has no database rules for the browser, so every action here first checks who is calling
 * (signed in, staff, their own agency) and then uses the service key. Nothing here reloads the page:
 * the screen updates itself, which keeps database traffic low.
 */

import { isUuid, type AdminClient } from '@/lib/portalAccess';
import { requireStaff, isMissingTable, fail, type Fail } from '@/lib/radar/server';
import { addChannelsToWarm } from '@/lib/warm/server';
import { safeUrl } from '@/lib/radar/parse';
import {
  isRadarLane,
  isRadarListKey,
  RADAR_COLUMNS,
  RADAR_LANES,
  type RadarChannel,
  type RadarExtra,
  type RadarInput,
  type RadarListKey,
} from '@/lib/radar/shared';

const SETUP_NOTE = 'Run supabase/radar_channels.sql in Supabase (SQL Editor) to switch on YouTube Radar.';
/** Ids or rows per call: the browser sends bigger jobs in pieces, so each request stays short. */
const MAX_PER_CALL = 200;
/** Supabase returns at most 1,000 rows per request, so lists are read in pages up to this many. */
const LIST_LIMIT = 5000;
const PAGE = 1000;

const clip = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const int = (v: unknown) => {
  const x = n(v);
  return x === null ? null : Math.round(x);
};

/* ── Read ─────────────────────────────────────────────────────────────────── */

/** Every channel in one list, best score first, read 1,000 at a time. */
async function readLane(admin: AdminClient, agencyId: string, lane: RadarListKey, columns: string) {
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
  /** The four Radar lists, plus Warm ('added'). */
  counts: Record<RadarListKey, number>;
  channels: RadarChannel[];
}

const ALL_KEYS: RadarListKey[] = [...RADAR_LANES.map(([k]) => k), 'added'];
const ZERO_COUNTS = Object.fromEntries(ALL_KEYS.map((k) => [k, 0])) as Record<RadarListKey, number>;

/** The counts for every list and the channels in one list (best score first). */
export async function getRadarDataAction(lane: string): Promise<({ success: true } & RadarData) | Fail> {
  try {
    if (!isRadarListKey(lane)) return { success: false, error: 'Unknown list.' };
    const { admin, agencyId } = await requireStaff();
    const countOf = (k: RadarListKey) =>
      admin.from('radar_channels').select('id', { count: 'exact', head: true }).eq('agency_id', agencyId).eq('lane', k);
    const [list, ...counts] = await Promise.all([readLane(admin, agencyId, lane, RADAR_COLUMNS), ...ALL_KEYS.map((k) => countOf(k))]);
    if (isMissingTable(list.error)) return { success: true, ready: false, note: SETUP_NOTE, counts: ZERO_COUNTS, channels: [] };
    if (list.error) return { success: false, error: list.error.message };
    const c = { ...ZERO_COUNTS };
    ALL_KEYS.forEach((k, i) => {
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
    if (!isRadarListKey(lane)) return { success: false, error: 'Unknown list.' };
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
    // Already in Warm or in a Warm Leads list: keep it there
    const moved = (k: string) => laneOf.get(k) === 'added' || laneOf.get(k) === 'listed';
    const keepLane = rows.filter((r) => moved(r.channel_key));
    const setLane = rows.filter((r) => !moved(r.channel_key));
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

/**
 * Add: Needs review or Waiting -> Warm. Skip: -> Skipped. Bring back: Skipped or Warm -> Needs review.
 * A channel already moved on is left alone, so two people pressing at once can't move it twice.
 */
export async function radarActAction(ids: string[], what: 'add' | 'skip' | 'restore'): Promise<{ success: true; done: number } | Fail> {
  try {
    if (!Array.isArray(ids) || !ids.length || ids.length > MAX_PER_CALL || !ids.every(isUuid)) {
      return { success: false, error: 'Nothing to do.' };
    }
    const rule = {
      add: { to: 'added', from: ['review', 'qualified'] },
      skip: { to: 'skipped', from: ['review', 'qualified', 'added'] },
      restore: { to: 'review', from: ['skipped', 'added'] },
    }[what];
    if (!rule) return { success: false, error: 'Unknown action.' };
    const { admin, agencyId, userId } = await requireStaff();
    const { data, error } = await admin
      .from('radar_channels')
      .update({ lane: rule.to, updated_at: new Date().toISOString() })
      .eq('agency_id', agencyId)
      .in('id', ids)
      .in('lane', rule.from)
      .select('id');
    if (error) return { success: false, error: error.message };
    const moved = ((data || []) as { id: string }[]).map((r) => r.id);
    if (what === 'add' && moved.length) {
      try {
        await addChannelsToWarm(admin, agencyId, userId, moved);
      } catch (e) {
        // Warm needs warm_leads.sql; the channels stay added and appear on Warm once it is run
        if (!isMissingTable(e as { code?: string })) throw e;
      }
    }
    if (what === 'restore') {
      // Back to Radar from Warm: its Warm row goes too
      for (let i = 0; i < moved.length; i += 100) {
        await admin.from('warm_leads').delete().eq('agency_id', agencyId).in('radar_channel_id', moved.slice(i, i + 100));
      }
    }
    return { success: true, done: moved.length };
  } catch (err) {
    return fail(err);
  }
}
