import { describe, it, expect, vi, afterEach } from 'vitest';
import { createYoutubeClient, YtApiError } from './youtubeApi';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('createYoutubeClient', () => {
  it('counts quota units per call, with search at 100', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json(200, { items: [] })));
    const yt = createYoutubeClient({ apiKey: 'k' });
    await yt.get('channels', { id: 'UC1' });
    await yt.get('search', { q: 'saas founder' });
    expect(yt.usage).toEqual({ units: 101, searchCalls: 1, requests: 2 });
  });

  it('stops at once with a clear message when the daily quota is used up', async () => {
    const fetchMock = vi.fn(async () => json(403, { error: { message: 'quota', errors: [{ reason: 'quotaExceeded' }] } }));
    vi.stubGlobal('fetch', fetchMock);
    const yt = createYoutubeClient({ apiKey: 'k' });
    await expect(yt.get('playlists', { id: 'PL1' })).rejects.toMatchObject({ reason: 'quotaExceeded' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("treats YouTube's daily search limit (sent as 429 rateLimitExceeded 'per day') as quota used up, without retrying", async () => {
    const fetchMock = vi.fn(async () =>
      json(429, {
        error: {
          message: "Quota exceeded for quota metric 'Search Queries' and limit 'Search Queries per day' of service 'youtube.googleapis.com'",
          errors: [{ reason: 'rateLimitExceeded' }],
        },
      })
    );
    vi.stubGlobal('fetch', fetchMock);
    const yt = createYoutubeClient({ apiKey: 'k' });
    await expect(yt.get('search', { q: 'x' })).rejects.toMatchObject({ reason: 'quotaExceeded', daily: 'search' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('retries a temporary YouTube error and then succeeds', async () => {
    vi.useFakeTimers();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(json(503, { error: { message: 'backend error' } }))
      .mockResolvedValueOnce(json(200, { items: [{ id: 'PL1' }] }));
    vi.stubGlobal('fetch', fetchMock);
    const yt = createYoutubeClient({ apiKey: 'k' });
    const pending = yt.get<{ items: unknown[] }>('playlists', { id: 'PL1' });
    await vi.runAllTimersAsync();
    expect((await pending).items).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('refuses a call that would go over the run budget, without sending it', async () => {
    const fetchMock = vi.fn(async () => json(200, { items: [] }));
    vi.stubGlobal('fetch', fetchMock);
    const yt = createYoutubeClient({ apiKey: 'k', budgetUnits: 50 });
    await expect(yt.get('search', { q: 'x' })).rejects.toBeInstanceOf(YtApiError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('explains a missing API key', async () => {
    const yt = createYoutubeClient({ apiKey: '' });
    await expect(yt.get('channels', { id: 'UC1' })).rejects.toMatchObject({ reason: 'missingKey' });
  });
});
