'use server';

/**
 * YouTube Prospect Engine, phase 1: seed playlists and the seed channel library.
 * Staff only. All YouTube calls happen here on the server; usage is recorded per day.
 */

import { createYoutubeClient, YtApiError } from '@/lib/prospectEngine/youtubeApi';
import { fetchPlaylistSnapshot, fetchVideoSeedSnapshot } from '@/lib/prospectEngine/playlistSnapshot';
import { parseSeedInput } from '@/lib/prospectEngine/youtubeInput';
import {
  requireStaff,
  usageToday,
  recordUsage,
  logEvent,
  fail,
  type Ctx,
  type Fail,
  type YoutubeUsageToday,
} from '@/lib/prospectEngine/serverContext';

export interface SeedPlaylist {
  id: string;
  playlist_id: string;
  kind?: 'playlist' | 'video';
  title: string | null;
  owner_channel_title: string | null;
  url: string;
  video_count: number;
  channel_count: number;
  is_active: boolean;
  last_synced_at: string | null;
  last_error: string | null;
  created_at: string;
}

export interface SeedChannelRow {
  id: string;
  channel_id: string;
  title: string | null;
  custom_url: string | null;
  thumbnail_url: string | null;
  subscriber_count: number | null;
  subscribers_hidden: boolean;
  video_count: number | null;
  view_count: number | null;
  declared_country: string | null;
  website: string | null;
  last_upload_at: string | null;
  created_at: string;
  playlists: string[];
}


/** Seed channels no longer in any playlist are removed (their YouTube data shouldn't be kept). */
async function removeOrphanSeedChannels(ctx: Ctx, channelRowIds: string[]) {
  if (channelRowIds.length === 0) return 0;
  const { data: stillLinked } = await ctx.supabase
    .from('yt_playlist_channels')
    .select('channel_row_id')
    .in('channel_row_id', channelRowIds);
  const linked = new Set((stillLinked || []).map((r) => r.channel_row_id as string));
  const orphans = channelRowIds.filter((id) => !linked.has(id));
  if (orphans.length === 0) return 0;
  await ctx.supabase
    .from('yt_channels')
    .delete()
    .eq('agency_id', ctx.profile.agency_id)
    .eq('source', 'seed')
    .in('id', orphans);
  return orphans.length;
}

/**
 * Read a playlist from YouTube and save it, its channels and their playlist videos.
 * Used for both adding and refreshing. On failure the playlist keeps its last good data.
 */
async function syncPlaylist(ctx: Ctx, playlistId: string, url: string, kind: 'playlist' | 'video' = 'playlist') {
  const today = await usageToday(ctx);
  const budgetUnits = Math.max(0, today.limit - today.reserved - today.used);
  const yt = createYoutubeClient({ budgetUnits });

  let snapshot;
  try {
    snapshot = kind === 'video' ? await fetchVideoSeedSnapshot(yt, playlistId) : await fetchPlaylistSnapshot(yt, playlistId);
  } catch (err) {
    await recordUsage(ctx, yt.usage);
    const message =
      err instanceof YtApiError && err.reason === 'budget'
        ? "Not enough of today's YouTube quota left to read this seed. Try again after midnight Pacific time."
        : (err as Error).message;
    await ctx.supabase
      .from('yt_seed_playlists')
      .update({ last_error: message, updated_at: new Date().toISOString() })
      .eq('agency_id', ctx.profile.agency_id)
      .eq('playlist_id', playlistId);
    await logEvent(ctx, err instanceof YtApiError && err.reason === 'quotaExceeded' ? 'quota_reached' : 'playlist_failed', message, {
      playlistId,
    });
    throw new Error(message);
  }
  await recordUsage(ctx, yt.usage);

  const now = new Date().toISOString();
  const agencyId = ctx.profile.agency_id;

  const { data: playlistRow, error: plErr } = await ctx.supabase
    .from('yt_seed_playlists')
    .upsert(
      {
        agency_id: agencyId,
        playlist_id: playlistId,
        kind,
        title: snapshot.title,
        owner_channel_title: snapshot.ownerChannelTitle,
        url,
        video_count: snapshot.videoCount,
        channel_count: snapshot.channels.length,
        last_synced_at: now,
        last_error: null,
        created_by: ctx.user.id,
        updated_at: now,
      },
      { onConflict: 'agency_id,playlist_id' }
    )
    .select('*')
    .single();
  if (plErr) throw plErr;

  // Channels: count the new ones, then upsert (a channel is stored once, however many playlists have it).
  const channelIds = snapshot.channels.map((c) => c.channelId);
  const { data: existing } = await ctx.supabase
    .from('yt_channels')
    .select('channel_id')
    .eq('agency_id', agencyId)
    .in('channel_id', channelIds.length ? channelIds : ['']);
  const existingIds = new Set((existing || []).map((r) => r.channel_id as string));

  const channelRows: { id: string; channel_id: string }[] = [];
  for (let i = 0; i < snapshot.channels.length; i += 200) {
    const { data, error } = await ctx.supabase
      .from('yt_channels')
      .upsert(
        snapshot.channels.slice(i, i + 200).map((c) => ({
          agency_id: agencyId,
          channel_id: c.channelId,
          source: 'seed',
          title: c.title,
          description: c.description,
          custom_url: c.customUrl,
          thumbnail_url: c.thumbnailUrl,
          published_at: c.publishedAt,
          subscriber_count: c.subscriberCount,
          subscribers_hidden: c.subscribersHidden,
          video_count: c.videoCount,
          view_count: c.viewCount,
          declared_country: c.declaredCountry,
          keywords: c.keywords,
          uploads_playlist_id: c.uploadsPlaylistId,
          last_upload_at: c.lastUploadAt,
          recent_videos: c.recentVideos,
          links: c.links,
          website: c.website,
          api_fetched_at: now,
          updated_at: now,
        })),
        { onConflict: 'agency_id,channel_id' }
      )
      .select('id, channel_id');
    if (error) throw error;
    channelRows.push(...(data || []));
  }
  const rowIdByChannel = new Map(channelRows.map((r) => [r.channel_id, r.id]));

  // Replace this playlist's channel links with the current ones.
  const { data: previousLinks } = await ctx.supabase
    .from('yt_playlist_channels')
    .select('channel_row_id')
    .eq('playlist_row_id', playlistRow.id);
  await ctx.supabase.from('yt_playlist_channels').delete().eq('playlist_row_id', playlistRow.id);
  if (snapshot.channels.length > 0) {
    const { error: linkErr } = await ctx.supabase.from('yt_playlist_channels').insert(
      snapshot.channels
        .filter((c) => rowIdByChannel.has(c.channelId))
        .map((c) => ({
          playlist_row_id: playlistRow.id,
          channel_row_id: rowIdByChannel.get(c.channelId),
          agency_id: agencyId,
          videos: c.playlistVideos,
        }))
    );
    if (linkErr) throw linkErr;
  }
  const currentRowIds = new Set(rowIdByChannel.values());
  const removed = await removeOrphanSeedChannels(
    ctx,
    (previousLinks || []).map((l) => l.channel_row_id as string).filter((id) => !currentRowIds.has(id))
  );

  const newChannels = channelIds.filter((id) => !existingIds.has(id)).length;
  await logEvent(
    ctx,
    'playlist_synced',
    `Synced "${snapshot.title}": ${snapshot.videoCount} videos, ${snapshot.channels.length} channels (${newChannels} new).`,
    { playlistId, units: yt.usage.units, unavailableVideos: snapshot.unavailableVideos, removedChannels: removed }
  );

  return {
    playlist: playlistRow as SeedPlaylist,
    newChannels,
    unavailableVideos: snapshot.unavailableVideos,
    unitsUsed: yt.usage.units,
  };
}

/* ── Actions ───────────────────────────────────────────────────────────────── */

export async function getSeedPlaylistsAction(): Promise<
  { success: true; playlists: SeedPlaylist[]; usage: YoutubeUsageToday } | Fail
> {
  try {
    const ctx = await requireStaff();
    const { data, error } = await ctx.supabase
      .from('yt_seed_playlists')
      .select('*')
      .eq('agency_id', ctx.profile.agency_id)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return { success: true, playlists: (data || []) as SeedPlaylist[], usage: await usageToday(ctx) };
  } catch (err) {
    return fail(err);
  }
}

/** Adds a seed from a playlist link or a single video link (the video's channel becomes a seed). */
export async function addSeedPlaylistAction(
  input: string
): Promise<{ success: true; playlist: SeedPlaylist; newChannels: number; unavailableVideos: number; unitsUsed: number } | Fail> {
  try {
    const parsed = parseSeedInput(input);
    if ('error' in parsed) return { success: false, error: parsed.error };
    const ctx = await requireStaff();
    const { data: already, error } = await ctx.supabase
      .from('yt_seed_playlists')
      .select('title')
      .eq('agency_id', ctx.profile.agency_id)
      .eq('playlist_id', parsed.id)
      .maybeSingle();
    if (error) throw error;
    if (already) {
      return { success: false, error: `"${already.title || 'This seed'}" is already added. Use Refresh to update it.` };
    }
    const url =
      parsed.kind === 'video' ? `https://www.youtube.com/watch?v=${parsed.id}` : `https://www.youtube.com/playlist?list=${parsed.id}`;
    return { success: true, ...(await syncPlaylist(ctx, parsed.id, url, parsed.kind)) };
  } catch (err) {
    return fail(err);
  }
}

export async function refreshSeedPlaylistAction(
  playlistRowId: string
): Promise<{ success: true; playlist: SeedPlaylist; newChannels: number; unavailableVideos: number; unitsUsed: number } | Fail> {
  try {
    const ctx = await requireStaff();
    const { data: row, error } = await ctx.supabase
      .from('yt_seed_playlists')
      .select('playlist_id, url, kind')
      .eq('agency_id', ctx.profile.agency_id)
      .eq('id', playlistRowId)
      .maybeSingle();
    if (error) throw error;
    if (!row) return { success: false, error: 'Seed not found.' };
    return { success: true, ...(await syncPlaylist(ctx, row.playlist_id, row.url, row.kind === 'video' ? 'video' : 'playlist')) };
  } catch (err) {
    return fail(err);
  }
}

export async function setSeedPlaylistActiveAction(playlistRowId: string, isActive: boolean): Promise<{ success: true } | Fail> {
  try {
    const ctx = await requireStaff();
    const { error } = await ctx.supabase
      .from('yt_seed_playlists')
      .update({ is_active: isActive, updated_at: new Date().toISOString() })
      .eq('agency_id', ctx.profile.agency_id)
      .eq('id', playlistRowId);
    if (error) throw error;
    return { success: true };
  } catch (err) {
    return fail(err);
  }
}

/** Deletes the playlist; channels that were only in this playlist are removed from the seed library too. */
export async function deleteSeedPlaylistAction(playlistRowId: string): Promise<{ success: true; removedChannels: number } | Fail> {
  try {
    const ctx = await requireStaff();
    const { data: row } = await ctx.supabase
      .from('yt_seed_playlists')
      .select('title')
      .eq('agency_id', ctx.profile.agency_id)
      .eq('id', playlistRowId)
      .maybeSingle();
    if (!row) return { success: false, error: 'Playlist not found.' };
    const { data: links } = await ctx.supabase
      .from('yt_playlist_channels')
      .select('channel_row_id')
      .eq('playlist_row_id', playlistRowId);
    const { error } = await ctx.supabase
      .from('yt_seed_playlists')
      .delete()
      .eq('agency_id', ctx.profile.agency_id)
      .eq('id', playlistRowId);
    if (error) throw error;
    const removedChannels = await removeOrphanSeedChannels(ctx, (links || []).map((l) => l.channel_row_id as string));
    await logEvent(ctx, 'playlist_deleted', `Deleted "${row.title || 'playlist'}" (${removedChannels} channels removed from the library).`);
    return { success: true, removedChannels };
  } catch (err) {
    return fail(err);
  }
}

export type SeedChannelSort = 'title' | 'subscribers' | 'last_upload' | 'imported';

/** The seed channel library, one page at a time. */
export async function listSeedChannelsAction(opts: {
  page?: number;
  pageSize?: number;
  search?: string;
  playlistRowId?: string;
  sort?: SeedChannelSort;
}): Promise<{ success: true; channels: SeedChannelRow[]; total: number } | Fail> {
  try {
    const ctx = await requireStaff();
    const pageSize = Math.min(100, Math.max(5, opts.pageSize || 25));
    const page = Math.max(1, opts.page || 1);

    let channelFilter: string[] | null = null;
    if (opts.playlistRowId) {
      const { data: links } = await ctx.supabase
        .from('yt_playlist_channels')
        .select('channel_row_id')
        .eq('playlist_row_id', opts.playlistRowId);
      channelFilter = (links || []).map((l) => l.channel_row_id as string);
      if (channelFilter.length === 0) return { success: true, channels: [], total: 0 };
    }

    let query = ctx.supabase
      .from('yt_channels')
      .select(
        'id, channel_id, title, custom_url, thumbnail_url, subscriber_count, subscribers_hidden, video_count, view_count, declared_country, website, last_upload_at, created_at',
        { count: 'exact' }
      )
      .eq('agency_id', ctx.profile.agency_id)
      .eq('source', 'seed');
    const search = (opts.search || '').trim().replace(/[%_,()]/g, ' ');
    if (search) query = query.or(`title.ilike.%${search}%,website.ilike.%${search}%,custom_url.ilike.%${search}%`);
    if (channelFilter) query = query.in('id', channelFilter);

    const sort = opts.sort || 'title';
    query =
      sort === 'subscribers'
        ? query.order('subscriber_count', { ascending: false, nullsFirst: false })
        : sort === 'last_upload'
          ? query.order('last_upload_at', { ascending: false, nullsFirst: false })
          : sort === 'imported'
            ? query.order('created_at', { ascending: false })
            : query.order('title', { ascending: true });

    const { data, count, error } = await query.range((page - 1) * pageSize, page * pageSize - 1);
    if (error) throw error;

    const ids = (data || []).map((c) => c.id as string);
    const playlistsByChannel = new Map<string, string[]>();
    if (ids.length) {
      const { data: links } = await ctx.supabase
        .from('yt_playlist_channels')
        .select('channel_row_id, yt_seed_playlists(title)')
        .in('channel_row_id', ids);
      for (const l of (links || []) as unknown as { channel_row_id: string; yt_seed_playlists: { title: string | null } | null }[]) {
        const title = l.yt_seed_playlists?.title || 'Playlist';
        playlistsByChannel.set(l.channel_row_id, [...(playlistsByChannel.get(l.channel_row_id) || []), title]);
      }
    }

    return {
      success: true,
      total: count ?? 0,
      channels: (data || []).map((c) => ({ ...(c as Omit<SeedChannelRow, 'playlists'>), playlists: playlistsByChannel.get(c.id as string) || [] })),
    };
  } catch (err) {
    return fail(err);
  }
}
