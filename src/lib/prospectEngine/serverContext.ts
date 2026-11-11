/**
 * Shared server helpers for the Prospect Engine: staff check, daily YouTube usage and the activity log.
 * Server only (imported by Server Actions).
 */
import { createClient } from '@/lib/supabase/server';
import { getOrCreateProfile } from '@/lib/profiles';
import type { YtUsage } from '@/lib/prospectEngine/youtubeApi';
import { youtubeQuotaDate } from '@/lib/prospectEngine/youtubeInput';

/** YouTube's default free quota. Set YOUTUBE_DAILY_QUOTA if Google grants more. */
export const DAILY_QUOTA = Number(process.env.YOUTUBE_DAILY_QUOTA) || 10_000;
/** Kept free for the Classify button in YT Sorting, which uses the same key. */
export const RESERVED_UNITS = 500;
export const MISSING_TABLE = '42P01';
export const SETUP_MESSAGE =
  'The Prospect Engine needs its database setup: run supabase/yt_prospect_engine_phase1.sql and yt_prospect_engine_phase2.sql in Supabase.';


/** YouTube's separate daily cap on search calls (about 100 by default). Set YOUTUBE_DAILY_SEARCHES if Google grants more. */
export const DAILY_SEARCHES = Number(process.env.YOUTUBE_DAILY_SEARCHES) || 100;
/** Searches kept free for the Classify button, which may use YouTube search to resolve channel handles. */
export const RESERVED_SEARCHES = 10;

export type Fail = { success: false; error: string; setupNeeded?: boolean };

export interface YoutubeUsageToday {
  used: number;
  limit: number;
  reserved: number;
  searchCalls: number;
  searchLimit: number;
}

export async function requireStaff() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Unauthorized');
  const profile = await getOrCreateProfile(supabase, user);
  if (!profile?.agency_id) throw new Error('No agency found');
  if (profile.role === 'client') throw new Error('Only the Amplio team can use the Prospect Engine.');
  return { supabase, user, profile };
}
export type Ctx = Awaited<ReturnType<typeof requireStaff>>;

export const isMissingTable = (e: { code?: string; message?: string } | null) =>
  Boolean(e && (e.code === MISSING_TABLE || /does not exist|schema cache/i.test(e.message || '')));

export const fail = (err: unknown): Fail => {
  const e = err as { code?: string; message?: string };
  if (isMissingTable(e)) return { success: false, error: SETUP_MESSAGE, setupNeeded: true };
  return { success: false, error: e?.message || 'Something went wrong.' };
};

/** True when YouTube refused searches today (its real limit can be used by other tools on the same key). */
async function searchLimitHitToday(ctx: Ctx): Promise<boolean> {
  const { count } = await ctx.supabase
    .from('yt_events')
    .select('id', { count: 'exact', head: true })
    .eq('agency_id', ctx.profile.agency_id)
    .eq('type', 'search_limit_reached')
    .eq('details->>quotaDate', youtubeQuotaDate());
  return (count ?? 0) > 0;
}

/** Records that YouTube refused searches for the rest of its day, so the page shows 0 left. */
export async function markSearchLimitReached(ctx: Ctx, message: string) {
  if (await searchLimitHitToday(ctx)) return;
  await logEvent(ctx, 'search_limit_reached', message, { quotaDate: youtubeQuotaDate() });
}

export async function usageToday(ctx: Ctx): Promise<YoutubeUsageToday> {
  const { data, error } = await ctx.supabase
    .from('yt_api_usage')
    .select('units, search_calls')
    .eq('agency_id', ctx.profile.agency_id)
    .eq('usage_date', youtubeQuotaDate())
    .maybeSingle();
  if (error) throw error;
  const exhausted = await searchLimitHitToday(ctx).catch(() => false);
  return {
    used: data?.units ?? 0,
    limit: DAILY_QUOTA,
    reserved: RESERVED_UNITS,
    searchCalls: exhausted ? DAILY_SEARCHES : data?.search_calls ?? 0,
    searchLimit: DAILY_SEARCHES,
  };
}

export async function recordUsage(ctx: Ctx, usage: YtUsage) {
  if (usage.requests === 0) return;
  await ctx.supabase.rpc('yt_add_api_usage', {
    p_agency_id: ctx.profile.agency_id,
    p_usage_date: youtubeQuotaDate(),
    p_units: usage.units,
    p_search_calls: usage.searchCalls,
    p_requests: usage.requests,
  });
}

export async function logEvent(ctx: Ctx, type: string, message: string, details: Record<string, unknown> = {}) {
  await ctx.supabase.from('yt_events').insert({
    agency_id: ctx.profile.agency_id,
    type,
    message,
    details,
    created_by: ctx.user.id,
  });
}

