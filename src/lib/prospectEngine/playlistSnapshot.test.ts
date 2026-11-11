import { describe, it, expect } from 'vitest';
import { fetchPlaylistSnapshot } from './playlistSnapshot';
import { YtApiError, type YoutubeClient } from './youtubeApi';

/** A fake YouTube that answers from canned pages, like the real API's response shapes. */
function fakeYoutube(handlers: Record<string, (p: Record<string, unknown>) => unknown>): YoutubeClient & { calls: string[] } {
  const calls: string[] = [];
  return {
    calls,
    usage: { units: 0, searchCalls: 0, requests: 0 },
    async get(resource: string, params: Record<string, unknown>) {
      calls.push(`${resource}:${params.pageToken || params.id || params.playlistId}`);
      return handlers[resource](params) as never;
    },
  } as YoutubeClient & { calls: string[] };
}

const item = (videoId: string, channelId: string | undefined, title: string) => ({
  snippet: { title, videoOwnerChannelId: channelId },
  contentDetails: { videoId, videoPublishedAt: '2026-10-01T00:00:00Z' },
});

describe('fetchPlaylistSnapshot', () => {
  it('reads every page, counts each channel once and keeps its videos from the playlist', async () => {
    const yt = fakeYoutube({
      playlists: () => ({ items: [{ snippet: { title: 'Ideal clients', channelTitle: 'Amplio' }, contentDetails: { itemCount: 4 } }] }),
      playlistItems: (p) => {
        if (p.playlistId === 'PL_SEED') {
          return p.pageToken
            ? { items: [item('v3', 'UC_A', 'A video 2'), item('v4', undefined, 'Private video')] }
            : { items: [item('v1', 'UC_A', 'A video 1'), item('v2', 'UC_B', 'B video 1')], nextPageToken: 'page2' };
        }
        // uploads playlists: newest first
        return { items: [item(`${p.playlistId}-new`, 'x', 'Latest upload')] };
      },
      channels: () => ({
        items: [
          {
            id: 'UC_A',
            snippet: { title: 'Acme SaaS', description: 'We build CRM software. https://acme.io', country: 'US', publishedAt: '2020-01-01T00:00:00Z' },
            statistics: { subscriberCount: '520', videoCount: '40', viewCount: '12000', hiddenSubscriberCount: false },
            contentDetails: { relatedPlaylists: { uploads: 'UU_A' } },
          },
          {
            id: 'UC_B',
            snippet: { title: 'Beta Agency', description: 'No links here' },
            statistics: { videoCount: '3', viewCount: '90', hiddenSubscriberCount: true },
            contentDetails: { relatedPlaylists: { uploads: 'UU_B' } },
          },
        ],
      }),
    });

    const snap = await fetchPlaylistSnapshot(yt, 'PL_SEED');

    expect(snap.title).toBe('Ideal clients');
    expect(snap.videoCount).toBe(4);
    expect(snap.unavailableVideos).toBe(1);
    expect(snap.channels.map((c) => c.channelId)).toEqual(['UC_A', 'UC_B']);

    const a = snap.channels[0];
    expect(a.playlistVideos.map((v) => v.id)).toEqual(['v1', 'v3']);
    expect(a.subscriberCount).toBe(520);
    expect(a.subscribersHidden).toBe(false);
    expect(a.declaredCountry).toBe('US');
    expect(a.website).toBe('https://acme.io');
    expect(a.lastUploadAt).toBe('2026-10-01T00:00:00Z');
    expect(a.recentVideos[0].title).toBe('Latest upload');

    const b = snap.channels[1];
    expect(b.subscriberCount).toBeNull();
    expect(b.subscribersHidden).toBe(true);
    expect(b.website).toBeNull();
  });

  it('says clearly when a playlist is private, deleted or missing', async () => {
    const yt = fakeYoutube({ playlists: () => ({ items: [] }) });
    await expect(fetchPlaylistSnapshot(yt, 'PL_GONE')).rejects.toMatchObject({
      reason: 'notFound',
      message: expect.stringMatching(/private|deleted/i),
    });
  });

  it('keeps going when one channel has no uploads list', async () => {
    const yt = fakeYoutube({
      playlists: () => ({ items: [{ snippet: { title: 'P' }, contentDetails: { itemCount: 1 } }] }),
      playlistItems: (p) => {
        if (p.playlistId === 'PL_X') return { items: [item('v1', 'UC_A', 't')] };
        throw new YtApiError('gone', 'notFound', 404);
      },
      channels: () => ({ items: [{ id: 'UC_A', snippet: { title: 'A' }, statistics: {}, contentDetails: { relatedPlaylists: { uploads: 'UU_A' } } }] }),
    });
    const snap = await fetchPlaylistSnapshot(yt, 'PL_X');
    expect(snap.channels[0].recentVideos).toEqual([]);
    expect(snap.channels[0].lastUploadAt).toBeNull();
  });
});

describe('company website from recent video descriptions', () => {
  it('uses a domain repeated across recent videos when the channel description has none, ignoring one-off guest links', async () => {
    const vid = (id: string, description: string) => ({
      snippet: { title: id, description, videoOwnerChannelId: 'UC_A' },
      contentDetails: { videoId: id, videoPublishedAt: '2026-10-01T00:00:00Z' },
    });
    const yt = fakeYoutube({
      playlists: () => ({ items: [{ snippet: { title: 'P' }, contentDetails: { itemCount: 1 } }] }),
      playlistItems: (p) =>
        p.playlistId === 'PL_W'
          ? { items: [item('v1', 'UC_A', 't')] }
          : {
              items: [
                vid('u1', 'Book a call: https://www.salesco.com/book\nGuest: https://guestone.io'),
                vid('u2', 'Learn more at salesco.com'),
                vid('u3', 'Guest site https://guesttwo.com'),
              ],
            },
      channels: () => ({ items: [{ id: 'UC_A', snippet: { title: 'Sales Co Podcast', description: 'Weekly sales podcast.' }, statistics: {}, contentDetails: { relatedPlaylists: { uploads: 'UU_A' } } }] }),
    });
    const snap = await fetchPlaylistSnapshot(yt, 'PL_W');
    expect(snap.channels[0].website).toBe('https://www.salesco.com');
  });
});
