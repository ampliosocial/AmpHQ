import { YtApiError, type YoutubeClient } from './youtubeApi';
import { extractDescriptionLinks, pickCompanyWebsite } from './youtubeInput';

/** Safety cap: 40 pages x 50 = 2,000 videos per playlist. */
const MAX_PLAYLIST_PAGES = 40;
const RECENT_UPLOADS = 5;
const UPLOAD_LOOKUP_CONCURRENCY = 8;

export interface SnapshotVideo {
  id: string;
  title: string;
  published_at: string | null;
}

export interface SnapshotChannel {
  channelId: string;
  title: string;
  description: string;
  customUrl: string | null;
  thumbnailUrl: string | null;
  publishedAt: string | null;
  subscriberCount: number | null;
  subscribersHidden: boolean;
  videoCount: number | null;
  viewCount: number | null;
  /** The country the owner typed into YouTube; not proof of where the business is. */
  declaredCountry: string | null;
  keywords: string | null;
  uploadsPlaylistId: string | null;
  lastUploadAt: string | null;
  recentVideos: SnapshotVideo[];
  links: string[];
  website: string | null;
  /** This channel's videos inside the seed playlist. */
  playlistVideos: SnapshotVideo[];
}

export interface PlaylistSnapshot {
  playlistId: string;
  title: string;
  ownerChannelTitle: string | null;
  videoCount: number;
  /** Deleted or private videos in the playlist (no channel to read). */
  unavailableVideos: number;
  channels: SnapshotChannel[];
}

/* Response shapes (only the fields used) */
interface PlaylistItem {
  snippet?: { title?: string; description?: string; videoOwnerChannelId?: string };
  contentDetails?: { videoId?: string; videoPublishedAt?: string };
}
interface ChannelItem {
  id: string;
  snippet?: {
    title?: string;
    description?: string;
    customUrl?: string;
    publishedAt?: string;
    country?: string;
    thumbnails?: { medium?: { url?: string }; default?: { url?: string } };
  };
  statistics?: { subscriberCount?: string; videoCount?: string; viewCount?: string; hiddenSubscriberCount?: boolean };
  contentDetails?: { relatedPlaylists?: { uploads?: string } };
  brandingSettings?: { channel?: { keywords?: string } };
}

const toNumber = (v: string | undefined): number | null => (v === undefined || v === '' ? null : Number(v));
const toVideo = (i: PlaylistItem): SnapshotVideo | null =>
  i.contentDetails?.videoId
    ? { id: i.contentDetails.videoId, title: i.snippet?.title || '', published_at: i.contentDetails.videoPublishedAt || null }
    : null;

/**
 * A company website from the latest video descriptions ("Book a call: acme.com"): a site that appears in
 * at least two of them, so a one-off guest link isn't taken for the channel's own company.
 */
function websiteFromVideos(descriptions: string[]): string | null {
  const counts = new Map<string, number>();
  for (const d of descriptions) {
    const sites = new Set(
      extractDescriptionLinks(d)
        .map((l) => pickCompanyWebsite([l]))
        .filter((x): x is string => Boolean(x))
        .map((origin) => origin.replace('://www.', '://'))
    );
    for (const site of sites) counts.set(site, (counts.get(site) || 0) + 1);
  }
  const best = [...counts.entries()].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1])[0];
  if (!best) return null;
  // Prefer the www form if that's how the channel writes it.
  const withWww = descriptions.join(' ').includes(best[0].replace('://', '://www.')) ? best[0].replace('://', '://www.') : best[0];
  return withWww;
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  });
  await Promise.all(workers);
  return out;
}

/**
 * Read a seed playlist from YouTube: its videos (all pages), the unique channels behind them,
 * each channel's details, and each channel's latest uploads.
 * Costs about: 1 + pages + ceil(channels / 50) + channels units.
 */
export async function fetchPlaylistSnapshot(yt: YoutubeClient, playlistId: string): Promise<PlaylistSnapshot> {
  // 1. The playlist itself. An empty result means private, deleted or never existed.
  const meta = await yt.get<{ items?: { snippet?: { title?: string; channelTitle?: string }; contentDetails?: { itemCount?: number } }[] }>(
    'playlists',
    { part: 'snippet,contentDetails', id: playlistId, maxResults: 1 }
  );
  const playlist = meta.items?.[0];
  if (!playlist) {
    throw new YtApiError(
      "YouTube couldn't find this playlist. It may be private, deleted, or the link may be wrong. Public and unlisted playlists work.",
      'notFound',
      404
    );
  }

  // 2. Every video in the playlist, page by page.
  const byChannel = new Map<string, SnapshotVideo[]>();
  let unavailableVideos = 0;
  let pageToken: string | undefined;
  for (let page = 0; page < MAX_PLAYLIST_PAGES; page++) {
    const res = await yt.get<{ items?: PlaylistItem[]; nextPageToken?: string }>('playlistItems', {
      part: 'snippet,contentDetails',
      playlistId,
      maxResults: 50,
      pageToken,
    });
    for (const it of res.items || []) {
      const channelId = it.snippet?.videoOwnerChannelId;
      const video = toVideo(it);
      if (!channelId || !video) {
        unavailableVideos++;
        continue;
      }
      byChannel.set(channelId, [...(byChannel.get(channelId) || []), video]);
    }
    pageToken = res.nextPageToken;
    if (!pageToken) break;
  }

  const channels = await fetchChannelSnapshots(yt, [...byChannel.keys()], byChannel);

  return {
    playlistId,
    title: playlist.snippet?.title || 'Untitled playlist',
    ownerChannelTitle: playlist.snippet?.channelTitle || null,
    videoCount: playlist.contentDetails?.itemCount ?? [...byChannel.values()].reduce((n, v) => n + v.length, 0) + unavailableVideos,
    unavailableVideos,
    channels,
  };
}

/**
 * Details and latest uploads for a list of channels: ceil(n / 50) + n units.
 * `playlistVideos` optionally attaches each channel's videos from a seed playlist.
 */
export async function fetchChannelSnapshots(
  yt: YoutubeClient,
  channelIds: string[],
  playlistVideos: Map<string, SnapshotVideo[]> = new Map()
): Promise<SnapshotChannel[]> {
  // 3. Channel details, 50 per call.
  const details = new Map<string, ChannelItem>();
  for (let i = 0; i < channelIds.length; i += 50) {
    const res = await yt.get<{ items?: ChannelItem[] }>('channels', {
      part: 'snippet,statistics,contentDetails,brandingSettings',
      id: channelIds.slice(i, i + 50).join(','),
      maxResults: 50,
    });
    for (const c of res.items || []) details.set(c.id, c);
  }

  // 4. Latest uploads per channel (1 unit each). A channel that fails here is kept without them.
  const channels = await mapLimit(channelIds, UPLOAD_LOOKUP_CONCURRENCY, async (channelId): Promise<SnapshotChannel> => {
    const c = details.get(channelId);
    const uploads = c?.contentDetails?.relatedPlaylists?.uploads || null;
    let recentVideos: SnapshotVideo[] = [];
    let recentDescriptions: string[] = [];
    if (uploads) {
      try {
        const res = await yt.get<{ items?: PlaylistItem[] }>('playlistItems', {
          part: 'snippet,contentDetails',
          playlistId: uploads,
          maxResults: RECENT_UPLOADS,
        });
        recentVideos = (res.items || []).map(toVideo).filter((v): v is SnapshotVideo => v !== null);
        recentDescriptions = (res.items || []).map((i) => i.snippet?.description || '');
      } catch (err) {
        if (err instanceof YtApiError && (err.reason === 'quotaExceeded' || err.reason === 'budget')) throw err;
      }
    }
    const description = c?.snippet?.description || '';
    const links = extractDescriptionLinks(description);
    const hidden = Boolean(c?.statistics?.hiddenSubscriberCount);
    const lastUploadAt =
      recentVideos
        .map((v) => v.published_at)
        .filter((d): d is string => Boolean(d))
        .sort()
        .pop() || null;
    return {
      channelId,
      title: c?.snippet?.title || '',
      description,
      customUrl: c?.snippet?.customUrl || null,
      thumbnailUrl: c?.snippet?.thumbnails?.medium?.url || c?.snippet?.thumbnails?.default?.url || null,
      publishedAt: c?.snippet?.publishedAt || null,
      subscriberCount: hidden ? null : toNumber(c?.statistics?.subscriberCount),
      subscribersHidden: hidden,
      videoCount: toNumber(c?.statistics?.videoCount),
      viewCount: toNumber(c?.statistics?.viewCount),
      declaredCountry: c?.snippet?.country || null,
      keywords: c?.brandingSettings?.channel?.keywords || null,
      uploadsPlaylistId: uploads,
      lastUploadAt,
      recentVideos,
      links,
      website: pickCompanyWebsite(links) || websiteFromVideos(recentDescriptions),
      playlistVideos: playlistVideos.get(channelId) || [],
    };
  });

  return channels.filter((c) => c.title || c.description);
}

/**
 * A single video as a seed: its channel becomes a seed channel. Costs about 3 units.
 * Returned in the same shape as a playlist so it is saved the same way.
 */
export async function fetchVideoSeedSnapshot(yt: YoutubeClient, videoId: string): Promise<PlaylistSnapshot> {
  const res = await yt.get<{ items?: { snippet?: { title?: string; channelId?: string; channelTitle?: string; publishedAt?: string } }[] }>(
    'videos',
    { part: 'snippet', id: videoId, maxResults: 1 }
  );
  const video = res.items?.[0]?.snippet;
  if (!video?.channelId) {
    throw new YtApiError("YouTube couldn't find this video. It may be private, deleted, or the link may be wrong.", 'notFound', 404);
  }
  const seedVideo: SnapshotVideo = { id: videoId, title: video.title || '', published_at: video.publishedAt || null };
  const channels = await fetchChannelSnapshots(yt, [video.channelId], new Map([[video.channelId, [seedVideo]]]));
  return {
    playlistId: videoId,
    title: video.title || 'Untitled video',
    ownerChannelTitle: video.channelTitle || null,
    videoCount: 1,
    unavailableVideos: 0,
    channels,
  };
}
