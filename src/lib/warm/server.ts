import type { AdminClient } from '@/lib/portalAccess';
import { RADAR_COLUMNS, type RadarChannel } from '@/lib/radar/shared';
import { WARM_POOL_NAME } from '@/lib/warm/shared';

/**
 * Server-only helpers for Warm. Warm is itself a list (warm_lists row named WARM_POOL_NAME, one per agency):
 * channels added from YouTube Radar land there with the same review columns as any Warm Leads list, and
 * "Move to Warm Leads" moves rows (with their notes and ratings) into a named list.
 */

/** The agency's Warm list, made the first time it is needed. */
export async function warmPoolId(admin: AdminClient, agencyId: string, userId: string): Promise<string> {
  const { data, error } = await admin.from('warm_lists').select('id').eq('agency_id', agencyId).eq('name', WARM_POOL_NAME).order('created_at').limit(1);
  if (error) throw error;
  if (data?.[0]?.id) return data[0].id as string;
  const { data: made, error: e2 } = await admin.from('warm_lists').insert({ agency_id: agencyId, name: WARM_POOL_NAME, created_by: userId }).select('id').single();
  if (e2) throw e2;
  return made.id as string;
}

/** A Radar channel as a row of a Warm list (its numbers copied in, the review empty). */
export function channelToLeadRow(c: RadarChannel, agencyId: string, listId: string, position: number) {
  return {
    agency_id: agencyId,
    list_id: listId,
    radar_channel_id: c.id,
    position,
    name: c.name,
    company: c.company || '',
    kind: c.kind,
    tier: c.tier,
    format: c.format,
    score: c.score,
    country: c.country,
    subscribers: c.subscribers,
    total_videos: c.total_videos,
    long_n: c.long_n,
    shorts_n: c.shorts_n,
    median_minutes: c.median_minutes,
    rhythm: c.rhythm,
    latest_days: c.latest_days,
    youtube: c.url,
    website: c.website,
    linkedin: c.linkedin,
    email: c.email,
  };
}

/** Next free position at the end of a list. */
async function nextPosition(admin: AdminClient, listId: string): Promise<number> {
  const { data } = await admin.from('warm_leads').select('position').eq('list_id', listId).order('position', { ascending: false }).limit(1);
  return ((data || [])[0]?.position ?? 0) + 1;
}

/**
 * Puts Radar channels (already in the 'added' lane) on Warm. Channels that are already on Warm or in a
 * Warm Leads list are skipped, so running it twice never makes a second row.
 */
export async function addChannelsToWarm(admin: AdminClient, agencyId: string, userId: string, channelIds: string[]) {
  if (!channelIds.length) return 0;
  const pool = await warmPoolId(admin, agencyId, userId);
  const have = new Set<string>();
  for (let i = 0; i < channelIds.length; i += 100) {
    const { data } = await admin.from('warm_leads').select('radar_channel_id').eq('agency_id', agencyId).in('radar_channel_id', channelIds.slice(i, i + 100));
    for (const r of (data || []) as { radar_channel_id: string }[]) have.add(r.radar_channel_id);
  }
  const todo = channelIds.filter((id) => !have.has(id));
  if (!todo.length) return 0;
  const channels: RadarChannel[] = [];
  for (let i = 0; i < todo.length; i += 100) {
    const { data, error } = await admin.from('radar_channels').select(RADAR_COLUMNS).eq('agency_id', agencyId).in('id', todo.slice(i, i + 100));
    if (error) throw error;
    channels.push(...((data || []) as RadarChannel[]));
  }
  channels.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
  const start = await nextPosition(admin, pool);
  const rows = channels.map((c, i) => channelToLeadRow(c, agencyId, pool, start + i));
  for (let i = 0; i < rows.length; i += 200) {
    const { error } = await admin.from('warm_leads').insert(rows.slice(i, i + 200));
    if (error) throw error;
  }
  return rows.length;
}

/** Channels in the 'added' lane with no Warm row yet (added before Warm had review columns). */
export async function syncAddedChannels(admin: AdminClient, agencyId: string, userId: string) {
  const { data } = await admin.from('radar_channels').select('id').eq('agency_id', agencyId).eq('lane', 'added').limit(5000);
  const ids = ((data || []) as { id: string }[]).map((r) => r.id);
  return addChannelsToWarm(admin, agencyId, userId, ids);
}
