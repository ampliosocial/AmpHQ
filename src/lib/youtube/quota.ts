import { createHash } from 'node:crypto';
import { after } from 'next/server';
import { getAdminClient } from '@/lib/portalAccess';

/**
 * YouTube Data API quota counter (table public.api_usage, see supabase/api_usage.sql).
 *
 * Google gives no way to read the quota left, so we count what we spend.
 * Costs per request: search = 100 units, everything else we call = 1 unit.
 * The quota resets at midnight Pacific time; default daily limit is 10,000
 * (override with YOUTUBE_DAILY_QUOTA if Google raised it for the project).
 */

export const YOUTUBE_DAILY_QUOTA = Number(process.env.YOUTUBE_DAILY_QUOTA) || 10000;

/**
 * Row name in api_usage: one per API key, so switching to a new key (a new Google
 * project with its own quota) starts from a full quota. Only a short one-way
 * fingerprint of the key is stored, never the key itself.
 */
export function youtubeUsageProvider(apiKey = process.env.YOUTUBE_API_KEY || process.env.NEXT_PUBLIC_YOUTUBE_API_KEY || ''): string {
  if (!apiKey) return 'youtube';
  return `youtube:${createHash('sha256').update(apiKey).digest('hex').slice(0, 10)}`;
}

/** Units one request to this endpoint costs. */
export function youtubeUnitCost(endpoint: string): number {
  return endpoint.replace(/^\/+/, '').split(/[/?]/)[0] === 'search' ? 100 : 1;
}

/** Today's date (YYYY-MM-DD) in Pacific time, when Google resets the quota. */
export function youtubeQuotaDay(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Los_Angeles',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

async function saveUnits(units: number) {
  try {
    const admin = getAdminClient();
    if (!admin) return;
    await admin.rpc('increment_api_usage', { p_provider: youtubeUsageProvider(), p_day: youtubeQuotaDay(), p_units: units });
  } catch {
    // Counting is best effort; a miss only makes the sidebar number a little low
  }
}

/** Count one YouTube request. Saved after the response is sent, so it adds no wait. */
export function recordYoutubeUnits(units: number) {
  if (!(units > 0)) return;
  try {
    after(() => saveUnits(units));
  } catch {
    // Outside a request (scripts, tests): save right away
    void saveUnits(units);
  }
}

/**
 * Google said the quota is used up. Our count can be low when the same key is
 * used outside AmpHQ (scripts, other tools), so top today's count up to the limit
 * and the sidebar shows 0 left until the reset.
 */
async function fillToLimit() {
  try {
    const admin = getAdminClient();
    if (!admin) return;
    const day = youtubeQuotaDay();
    const { data } = await admin.from('api_usage').select('units').eq('provider', youtubeUsageProvider()).eq('day', day).maybeSingle();
    const missing = YOUTUBE_DAILY_QUOTA - (Number(data?.units) || 0);
    if (missing > 0) await admin.rpc('increment_api_usage', { p_provider: youtubeUsageProvider(), p_day: day, p_units: missing });
  } catch {
    // Best effort
  }
}

export function markYoutubeQuotaExhausted() {
  try {
    after(() => fillToLimit());
  } catch {
    void fillToLimit();
  }
}

/** Units spent today and the daily limit. `ready` is false until the SQL has been run. */
export async function getYoutubeUsageToday(): Promise<{ used: number; limit: number; ready: boolean }> {
  const admin = getAdminClient();
  if (!admin) return { used: 0, limit: YOUTUBE_DAILY_QUOTA, ready: false };
  const { data, error } = await admin
    .from('api_usage')
    .select('units')
    .eq('provider', youtubeUsageProvider())
    .eq('day', youtubeQuotaDay())
    .maybeSingle();
  if (error) return { used: 0, limit: YOUTUBE_DAILY_QUOTA, ready: false };
  return { used: Number(data?.units) || 0, limit: YOUTUBE_DAILY_QUOTA, ready: true };
}
