import type { AdminClient } from '@/lib/portalAccess';
import { RADAR_COLUMNS, type RadarChannel } from '@/lib/radar/shared';
import { WARM_POOL_NAME } from '@/lib/warm/shared';

/**
 * Server-only helpers for Warm sets. Each set is a warm_lists row (name, created by, date, access) and its
 * channels are warm_leads rows with the review columns. Not a 'use server' file: never callable from the browser.
 */

/** A Radar channel as a row of a Warm set (its numbers copied in, the review empty). */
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

/** Next free position at the end of a set. */
async function nextPosition(admin: AdminClient, listId: string): Promise<number> {
  const { data } = await admin.from('warm_leads').select('position').eq('list_id', listId).order('position', { ascending: false }).limit(1);
  return ((data || [])[0]?.position ?? 0) + 1;
}

/** Copies Radar channels into a set (best score first). Channels already in any Warm set are skipped. */
export async function addChannelsToList(admin: AdminClient, agencyId: string, listId: string, channelIds: string[]) {
  if (!channelIds.length) return 0;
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
  const start = await nextPosition(admin, listId);
  const rows = channels.map((c, i) => channelToLeadRow(c, agencyId, listId, start + i));
  for (let i = 0; i < rows.length; i += 200) {
    const { error } = await admin.from('warm_leads').insert(rows.slice(i, i + 200));
    if (error) throw error;
  }
  return rows.length;
}

/**
 * Before Warm had named sets there was one Warm list. The first time Warm opens it becomes a normal set
 * ("Warm · 2 Dec 2026"), and channels added back then that have no row yet are put in it, so nothing is lost.
 */
export async function migrateOldWarm(admin: AdminClient, agencyId: string, userId: string) {
  const { data: pools } = await admin.from('warm_lists').select('id, created_at').eq('agency_id', agencyId).eq('name', WARM_POOL_NAME).limit(5);
  const { data: added } = await admin.from('radar_channels').select('id').eq('agency_id', agencyId).eq('lane', 'added').limit(5000);
  const addedIds = ((added || []) as { id: string }[]).map((r) => r.id);
  if (!pools?.length && !addedIds.length) return;

  const label = (iso?: string) =>
    `Warm · ${new Date(iso || Date.now()).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })}`;
  let target = pools?.[0]?.id as string | undefined;
  for (const p of (pools || []) as { id: string; created_at: string }[]) {
    await admin.from('warm_lists').update({ name: label(p.created_at) }).eq('id', p.id);
  }
  if (addedIds.length) {
    const { data: rows } = await admin.from('warm_leads').select('radar_channel_id').eq('agency_id', agencyId).in('radar_channel_id', addedIds.slice(0, 1000));
    const listed = new Set(((rows || []) as { radar_channel_id: string }[]).map((r) => r.radar_channel_id));
    const missing = addedIds.filter((id) => !listed.has(id));
    if (missing.length) {
      if (!target) {
        const { data } = await admin.from('warm_lists').insert({ agency_id: agencyId, name: label(), created_by: userId }).select('id').single();
        target = data?.id;
      }
      if (target) await addChannelsToList(admin, agencyId, target, missing);
    }
  }
}

/** Who may open a set: everyone when it has no access list, else those people, its maker and super admins. */
export function canOpenList(list: { created_by?: string | null; allowed_user_ids?: string[] | null }, userId: string, role: string) {
  const allowed = list.allowed_user_ids || [];
  return !allowed.length || role === 'super_admin' || list.created_by === userId || allowed.includes(userId);
}
