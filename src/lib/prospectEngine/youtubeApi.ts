/**
 * YouTube Data API v3 client for the Prospect Engine. Server only: it uses YOUTUBE_API_KEY.
 * Counts quota units per request (https://developers.google.com/youtube/v3/determine_quota_cost)
 * and retries temporary failures with backoff. Quota errors stop immediately.
 */

const BASE_URL = 'https://www.googleapis.com/youtube/v3';
const TIMEOUT_MS = 20_000;
const MAX_RETRIES = 3;

/** Units each list call costs. Search is far more expensive than everything else. */
export const YT_UNIT_COST: Record<string, number> = {
  playlists: 1,
  playlistItems: 1,
  channels: 1,
  videos: 1,
  search: 100,
};

export type YtErrorReason =
  | 'missingKey'
  | 'quotaExceeded'
  | 'notFound'
  | 'forbidden'
  | 'badRequest'
  | 'unavailable'
  | 'budget';

export class YtApiError extends Error {
  constructor(
    message: string,
    public reason: YtErrorReason,
    public status = 0,
    /** Which daily limit ran out: the 10,000-unit pool or the separate search-call limit. */
    public daily: 'units' | 'search' | null = null
  ) {
    super(message);
    this.name = 'YtApiError';
  }
}

export interface YtUsage {
  units: number;
  searchCalls: number;
  requests: number;
}

export interface YoutubeClient {
  get<T = Record<string, unknown>>(resource: keyof typeof YT_UNIT_COST, params: Record<string, string | number | undefined>): Promise<T>;
  /** Units used by this client so far (to save to the daily usage table). */
  usage: YtUsage;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function classify(status: number, reason: string, message: string): YtApiError {
  if (reason === 'quotaExceeded' || reason === 'dailyLimitExceeded') {
    return new YtApiError("Today's YouTube API quota is used up. It resets at midnight Pacific time.", 'quotaExceeded', status, 'units');
  }
  // The separate daily cap on search calls arrives as 429 rateLimitExceeded, with "per day" in the message.
  if (/per day/i.test(message) && /search/i.test(message)) {
    return new YtApiError(
      "Today's YouTube searches are used up (other tools on this API key, like Classify, share them). They reset at midnight Pacific time, about 1:30 PM IST.",
      'quotaExceeded',
      status,
      'search'
    );
  }
  if (/per day/i.test(message)) {
    return new YtApiError("Today's YouTube API quota is used up. It resets at midnight Pacific time.", 'quotaExceeded', status, 'units');
  }
  // Per-minute rate limits are temporary; they are retried like server errors.
  if (reason === 'rateLimitExceeded' || reason === 'userRateLimitExceeded') {
    return new YtApiError('YouTube asked us to slow down.', 'unavailable', 429);
  }
  if (status === 404 || /notFound$/i.test(reason)) return new YtApiError(message || 'Not found on YouTube.', 'notFound', status);
  if (status === 403) return new YtApiError(message || 'YouTube refused this request.', 'forbidden', status);
  if (status === 400) return new YtApiError(message || 'YouTube rejected the request.', 'badRequest', status);
  return new YtApiError(message || `YouTube request failed (${status}).`, 'unavailable', status);
}

/**
 * `budgetUnits`: the most units this client may spend; a request that would go over it is refused
 * before it is sent, so a run never eats the whole day's quota.
 */
export function createYoutubeClient(opts: { apiKey?: string; budgetUnits?: number } = {}): YoutubeClient {
  const apiKey = opts.apiKey ?? process.env.YOUTUBE_API_KEY ?? '';
  const usage: YtUsage = { units: 0, searchCalls: 0, requests: 0 };

  async function get<T>(resource: string, params: Record<string, string | number | undefined>): Promise<T> {
    if (!apiKey) throw new YtApiError('YouTube API key is missing. Add YOUTUBE_API_KEY to the environment.', 'missingKey');
    const cost = YT_UNIT_COST[resource] ?? 1;
    if (opts.budgetUnits !== undefined && usage.units + cost > opts.budgetUnits) {
      throw new YtApiError('Stopped to stay within the YouTube budget for this run.', 'budget');
    }

    const qs = new URLSearchParams({ key: apiKey });
    for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') qs.set(k, String(v));

    for (let attempt = 0; ; attempt++) {
      usage.units += cost;
      usage.requests += 1;
      if (resource === 'search') usage.searchCalls += 1;

      let res: Response;
      try {
        res = await fetch(`${BASE_URL}/${resource}?${qs}`, { signal: AbortSignal.timeout(TIMEOUT_MS), cache: 'no-store' });
      } catch {
        if (attempt < MAX_RETRIES) {
          await sleep(2 ** attempt * 1000);
          continue;
        }
        throw new YtApiError('Could not reach YouTube. Check the connection and try again.', 'unavailable');
      }

      if (res.ok) return (await res.json()) as T;

      const body = (await res.json().catch(() => null)) as { error?: { message?: string; errors?: { reason?: string }[] } } | null;
      const reason = body?.error?.errors?.[0]?.reason || '';
      const err = classify(res.status, reason, body?.error?.message || '');
      const temporary = err.reason === 'unavailable' && (res.status >= 500 || err.status === 429);
      if (temporary && attempt < MAX_RETRIES) {
        await sleep(2 ** attempt * 1000);
        continue;
      }
      throw err;
    }
  }

  return { get, usage } as YoutubeClient;
}
