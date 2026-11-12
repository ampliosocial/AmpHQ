import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/youtube/quota', () => ({ recordYoutubeUnits: vi.fn(), youtubeUnitCost: () => 1 }));

import { describeYoutubeError, resolveChannelId, YoutubeApiError } from './classifier';

/** Google's error body shape for the YouTube Data API. */
const googleError = (status: number, message: string, reason: string, detailReason?: string) =>
  JSON.stringify({
    error: {
      code: status,
      message,
      errors: [{ message, domain: 'global', reason }],
      ...(detailReason ? { details: [{ '@type': 'type.googleapis.com/google.rpc.ErrorInfo', reason: detailReason }] } : {}),
    },
  });

const mockFetch = (status: number, body: string) => {
  const fn = vi.fn(async () => new Response(body, { status }));
  vi.stubGlobal('fetch', fn);
  return fn;
};

afterEach(() => vi.unstubAllGlobals());

describe('describeYoutubeError', () => {
  it('names a website (referrer) restriction on the key', () => {
    const e = describeYoutubeError(
      403,
      googleError(403, 'Requests from referer <empty> are blocked.', 'forbidden', 'API_KEY_HTTP_REFERRER_BLOCKED')
    );
    expect(e.fatal).toBe(true);
    expect(e.reason).toBe('API_KEY_HTTP_REFERRER_BLOCKED');
    expect(e.message).toMatch(/website \(HTTP referrer\) restriction/);
  });

  it('names an invalid key', () => {
    const e = describeYoutubeError(400, googleError(400, 'API key not valid. Please pass a valid API key.', 'badRequest', 'API_KEY_INVALID'));
    expect(e.fatal).toBe(true);
    expect(e.message).toMatch(/not valid/);
  });

  it('names the API being switched off', () => {
    const e = describeYoutubeError(
      403,
      googleError(403, 'YouTube Data API v3 has not been used in project 123 before or it is disabled.', 'accessNotConfigured', 'SERVICE_DISABLED')
    );
    expect(e.fatal).toBe(true);
    expect(e.message).toMatch(/not enabled/);
  });

  it('names an exceeded quota', () => {
    const e = describeYoutubeError(403, googleError(403, 'The request cannot be completed because you have exceeded your quota.', 'quotaExceeded'));
    expect(e.fatal).toBe(true);
    expect(e.message).toMatch(/quota exceeded/);
  });

  it('treats a rate limit as worth retrying, not fatal', () => {
    const e = describeYoutubeError(429, googleError(429, 'Rate limit exceeded', 'rateLimitExceeded'));
    expect(e.fatal).toBe(false);
  });

  it('treats a 400 about one channel as not fatal', () => {
    const e = describeYoutubeError(400, googleError(400, 'Invalid value for forHandle', 'invalidParameter'));
    expect(e.fatal).toBe(false);
  });

  it('copes with a body that is not JSON', () => {
    const e = describeYoutubeError(403, '<html>Forbidden</html>');
    expect(e).toBeInstanceOf(YoutubeApiError);
    expect(e.fatal).toBe(true);
  });
});

describe('resolveChannelId', () => {
  it('throws the real key error instead of returning null', async () => {
    mockFetch(403, googleError(403, 'Requests from referer <empty> are blocked.', 'forbidden', 'API_KEY_HTTP_REFERRER_BLOCKED'));
    await expect(resolveChannelId('https://www.youtube.com/@somehost', 'KEY')).rejects.toMatchObject({
      fatal: true,
      reason: 'API_KEY_HTTP_REFERRER_BLOCKED',
    });
  });

  it('does not retry a fatal error', async () => {
    const fn = mockFetch(400, googleError(400, 'API key not valid.', 'badRequest', 'API_KEY_INVALID'));
    await expect(resolveChannelId('@somehost', 'KEY')).rejects.toBeInstanceOf(YoutubeApiError);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('still returns null when the handle does not exist', async () => {
    mockFetch(200, JSON.stringify({ kind: 'youtube#channelListResponse', pageInfo: { totalResults: 0 } }));
    await expect(resolveChannelId('https://youtube.com/@nobody-here', 'KEY')).resolves.toBeNull();
  });

  it('returns a channel ID from the URL without calling the API', async () => {
    const fn = mockFetch(500, '');
    await expect(resolveChannelId('https://www.youtube.com/channel/UCabcdefghijklmnopqrstuv', 'KEY')).resolves.toBe(
      'UCabcdefghijklmnopqrstuv'
    );
    expect(fn).not.toHaveBeenCalled();
  });
});
