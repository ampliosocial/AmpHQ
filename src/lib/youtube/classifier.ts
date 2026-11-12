import { YtClassificationResult, YtTier, YtVerdict } from '@/types/crm';
import { markYoutubeQuotaExhausted, recordYoutubeUnits, youtubeUnitCost } from '@/lib/youtube/quota';

const YT_BASE = 'https://www.googleapis.com/youtube/v3';

const SHORT_SECONDS = 70;
const LONG_MIN = 35 * 60; // 35 minutes threshold for long-form / podcast duration
const VERY_LONG_MIN = 45 * 60;

// Signal Regex Patterns
const EP_TITLE = /(\b(ep|episode)\.?\s*#?\d+|#\d{1,4}\b|\bE\d{1,3}\b|\bS\d+\s*E\d+\b|\bseason\s*\d+)/i;
const GUEST_TITLE = /(\b(ft\.?|feat\.?|featuring|interview with|in conversation with|fireside chat with|roundtable with|talks with|meets|joins|q&a with)\b|\binterview\b|\binterviews\b|\bconversations? with [A-Z])/i;
// Exclude common feature words from guest name matching (e.g. "with Real-time Tracking", "with Customer Portals")
const NON_PERSON_TERMS = /\b(real[- ]time|tracking|portals?|features?|software|system|integration|management|analytics|modules?|automation|industry|solutions?|data|cloud|tools?|app|workflow)\b/i;
const GUEST_NAME = /\b(with|ft\.?|feat\.?|featuring|meets|joins)\s+(?:(dr\.?|coach|pastor|mr\.?|mrs\.?|ms\.?)\s+)?([A-Z][a-z]+)\s+([A-Z][a-z]+)/;
const PODCAST_WORD = /\b(pod\s?cast|podcasts)\b/i;
const CHANNEL_POD = /(\b(pod\s?cast|podcasts)\b|\bthe [\w' ]{2,30} (show|podcast)\b|\b[\w'\-]{2,20} (show|podcast)\b|\bhosted by\b|\byour host\b|\bnew episodes\b|\blisten on (apple|spotify)\b|\bweekly show\b|\bconversations with\b)/i;
const DESC_PHRASES = /(\bin this episode\b|\bon this episode\b|\bin today'?s episode\b|\bthis week'?s episode\b|\bmy guest today\b|\bour guest today\b|\btoday'?s guest\b|\btoday i'?m joined by\b|\btoday we'?re joined by\b|\bwe sit down with\b|\bsits down with\b|\bshow notes\b|\bwelcome to the podcast\b|\bsubscribe to the podcast\b|\bnew episodes (every|weekly)\b|\bhosted by\b|\byour host\b|\bin this conversation\b|\bfull interview\b|\binterview with\b)/i;
const PODCAST_LINKS = /(podcasts\.apple\.com|open\.spotify\.com\/(show|episode)|spotify\.link|podcasts\.google\.com|pca\.st|overcast\.fm|buzzsprout\.com|libsyn\.com|anchor\.fm|podbean\.com|simplecast\.com|megaphone\.fm|captivate\.fm|transistor\.fm|rss\.com|acast\.com|castos\.com|podcasts\.amazon|music\.amazon\.com\/podcasts)/i;
const TIMESTAMPS = /^\s*\(?\d{1,2}:\d{2}(:\d{2})?\)?\s/m;
const WEBINAR_WORDS = /\b(webinar|masterclass|master class|workshop|keynote|panel( discussion)?|town hall|summit)\b/i;
const TUTORIAL_OR_SOLO = /\b(tutorial|how to|course|demo|walkthrough|presentation|overview|setup|guide|training|module|erp|software)\b/i;
const PLAYLIST_POD = /(\b(pod\s?cast|podcasts)\b|\bfull episodes?\b|\bepisodes\b|\bseason\s*\d+\b|\binterviews\b)/i;
const NOISE_TITLE = /\b(trailer|teaser|official video|music video|lyrics|unboxing)\b/i;

export interface RawVideoItem {
  title: string;
  desc: string;
  published: string;
  seconds: number;
}

export interface RawChannelData {
  channelId: string;
  title: string;
  description: string;
  country?: string;
  subs: number;
  videoCount?: number;
  videos: RawVideoItem[];
  playlists?: string[];
  error?: string;
}

/**
 * Parses ISO 8601 duration (e.g. PT1H23M45S) into total seconds.
 */
export function parseIsoDuration(iso?: string | null): number {
  if (!iso) return 0;
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return 0;
  const hours = parseInt(match[1] || '0', 10);
  const minutes = parseInt(match[2] || '0', 10);
  const seconds = parseInt(match[3] || '0', 10);
  return hours * 3600 + minutes * 60 + seconds;
}

/**
 * An error from Google that is not about one channel: a bad or restricted API key, the API switched off,
 * or the daily quota used up. Every later request fails the same way, so a batch should stop on it.
 */
export class YoutubeApiError extends Error {
  constructor(
    message: string,
    /** Google's reason code, e.g. API_KEY_HTTP_REFERRER_BLOCKED, keyInvalid, quotaExceeded. */
    public reason: string,
    public status: number,
    /** True when retrying or moving to the next channel can't help. */
    public fatal: boolean
  ) {
    super(message);
    this.name = 'YoutubeApiError';
  }
}

/** Turn Google's error reply into a message that says what to fix. */
export function describeYoutubeError(status: number, body: string): YoutubeApiError {
  let message = '';
  const reasons: string[] = [];
  try {
    const err = JSON.parse(body)?.error;
    message = String(err?.message || '');
    for (const e of err?.errors || []) if (e?.reason) reasons.push(String(e.reason));
    for (const d of err?.details || []) if (d?.reason) reasons.push(String(d.reason));
  } catch {
    message = body.slice(0, 200);
  }
  const all = `${reasons.join(' ')} ${message}`.toLowerCase();
  const reason = reasons[reasons.length - 1] || `http_${status}`;
  const google = message ? ` Google says: "${message.replace(/<[^>]+>/g, '').slice(0, 200)}"` : '';

  if (/quotaexceeded|dailylimitexceeded|quota/.test(all) && !/ratelimit/.test(all)) {
    return new YoutubeApiError('YouTube Data API quota exceeded. It resets at midnight Pacific time.', reason, status, true);
  }
  if (/ratelimitexceeded|userratelimitexceeded/.test(all)) {
    return new YoutubeApiError(`YouTube is rate limiting requests. Try again in a minute.${google}`, reason, status, false);
  }
  if (/referrer_blocked|refererblocked|referer/.test(all)) {
    return new YoutubeApiError(
      'The YouTube API key has a website (HTTP referrer) restriction, so the server is blocked. In Google Cloud, set YOUTUBE_API_KEY to a key with no website restriction (restrict it to YouTube Data API v3 instead).' + google,
      reason, status, true
    );
  }
  if (/ip_address_blocked|ipreferblocked|ip address/.test(all)) {
    return new YoutubeApiError('The YouTube API key has an IP address restriction that blocks the server.' + google, reason, status, true);
  }
  if (/api_key_invalid|keyinvalid|api key not valid|api_key_expired|expired/.test(all)) {
    return new YoutubeApiError('The YouTube API key is not valid or has expired. Check YOUTUBE_API_KEY in the environment.' + google, reason, status, true);
  }
  if (/service_disabled|accessnotconfigured|has not been used|is disabled/.test(all)) {
    return new YoutubeApiError("YouTube Data API v3 is not enabled in the API key's Google Cloud project." + google, reason, status, true);
  }
  if (/api_key_service_blocked|blocked/.test(all)) {
    return new YoutubeApiError('The YouTube API key is not allowed to call YouTube Data API v3 (API restriction on the key).' + google, reason, status, true);
  }
  if (status === 400 || status === 404) {
    // About this one request (an odd handle or ID), not the key
    return new YoutubeApiError(`YouTube could not read this channel (${status}).${google}`, reason, status, false);
  }
  return new YoutubeApiError(`YouTube API error (${status}).${google}`, reason, status, status === 401 || status === 403);
}

/**
 * Generic YouTube Data API caller. Retries network errors, 5xx and rate limits; throws Google's real
 * reason for anything else instead of hiding it as "no channel found".
 */
async function ytGet<T = Record<string, unknown>>(
  endpoint: string,
  params: Record<string, string | number | boolean>,
  apiKey: string
): Promise<T | null> {
  const url = new URL(`${YT_BASE}/${endpoint}`);
  url.searchParams.set('key', apiKey);
  Object.entries(params).forEach(([k, v]) => {
    url.searchParams.set(k, String(v));
  });

  const wait = (attempt: number) => new Promise((resolve) => setTimeout(resolve, 1000 * (attempt + 1)));

  for (let attempt = 0; ; attempt++) {
    let res: Response;
    try {
      // Every request Google receives costs quota, even failed ones
      recordYoutubeUnits(youtubeUnitCost(endpoint));
      // Next caches only 200 replies, so an error is never served from cache after the key is fixed
      res = await fetch(url.toString(), {
        method: 'GET',
        headers: { Accept: 'application/json' },
        next: { revalidate: 3600 },
      } as RequestInit);
    } catch (err) {
      if (attempt === 2) throw err;
      await wait(attempt);
      continue;
    }

    if (res.status === 200) return (await res.json()) as T;
    if (res.status === 404) return null;

    const error = describeYoutubeError(res.status, await res.text());
    // Google is the real source of truth: once it says the quota is gone, the sidebar shows "Used up"
    if (error.fatal && error.message.startsWith('YouTube Data API quota exceeded')) markYoutubeQuotaExhausted();
    // Only server errors and rate limits can pass on a second try
    const retryable = !error.fatal && (res.status >= 500 || res.status === 429 || /ratelimit/i.test(error.reason));
    if (!retryable || attempt === 2) throw error;
    await wait(attempt);
  }
}

/**
 * Resolves any YouTube URL, @handle, username or UC ID into a canonical UC... Channel ID
 */
export async function resolveChannelId(link: string, apiKey: string): Promise<string | null> {
  let clean = (link || '').trim();
  if (!clean) return null;

  // Direct Channel ID
  if (/^UC[\w-]{22}$/.test(clean)) {
    return clean;
  }

  if (clean.startsWith('@')) {
    clean = 'https://youtube.com/' + clean;
  }
  if (!clean.startsWith('http')) {
    clean = 'https://' + clean;
  }

  let pathParts: string[];
  try {
    pathParts = new URL(clean).pathname.replace(/^\/|\/$/g, '').split('/');
  } catch {
    return null; // Not a URL at all
  }
  const firstSegment = pathParts[0] || '';

  // API errors are thrown on purpose: a bad key must not look like a bad link
  if (firstSegment === 'channel' && pathParts[1]) {
    return pathParts[1];
  }
  if (firstSegment.startsWith('@')) {
    const data = await ytGet<{ items?: { id: string }[] }>('channels', { part: 'id', forHandle: firstSegment }, apiKey);
    return data?.items?.[0]?.id || null;
  }
  if (firstSegment === 'user' && pathParts[1]) {
    const data = await ytGet<{ items?: { id: string }[] }>('channels', { part: 'id', forUsername: pathParts[1] }, apiKey);
    return data?.items?.[0]?.id || null;
  }
  if (firstSegment === 'c' && pathParts[1]) {
    const data = await ytGet<{ items?: { id: string }[] }>('channels', { part: 'id', forHandle: '@' + pathParts[1] }, apiKey);
    return data?.items?.[0]?.id || null;
  }
  // Bare custom handle without prefix e.g. youtube.com/somehandle
  if (firstSegment && !['watch', 'playlist', 'results', 'feed'].includes(firstSegment)) {
    const handleData = await ytGet<{ items?: { id: string }[] }>('channels', { part: 'id', forHandle: '@' + firstSegment }, apiKey);
    if (handleData?.items?.[0]?.id) return handleData.items[0].id;
  }
  return null;
}

/**
 * Fetch channel snippet, stats, and last 30 uploads from YouTube Data API
 */
export async function fetchChannelData(
  channelId: string,
  apiKey: string,
  includePlaylists = true
): Promise<RawChannelData> {
  interface ChannelResponse {
    items?: Array<{
      snippet: { title: string; description: string; country?: string };
      statistics: { subscriberCount?: string; videoCount?: string };
    }>;
  }

  const chRes = await ytGet<ChannelResponse>('channels', { part: 'snippet,statistics', id: channelId }, apiKey);
  if (!chRes?.items || chRes.items.length === 0) {
    return {
      channelId,
      title: '',
      description: '',
      subs: 0,
      videoCount: 0,
      videos: [],
      error: 'Channel not found',
    };
  }

  const ch = chRes.items[0];
  const subs = parseInt(ch.statistics?.subscriberCount || '0', 10);
  const videoCount = parseInt(ch.statistics?.videoCount || '0', 10);
  const uploadsPlaylistId = 'UU' + channelId.substring(2);

  interface PlaylistItemsResponse {
    items?: Array<{
      contentDetails: { videoId: string };
    }>;
    nextPageToken?: string;
  }

  const allVideoIds: string[] = [];
  let pageToken: string | undefined = undefined;
  const maxPages = 10; // Fetch up to 500 videos (50 per page) to cover entire channel uploads while protecting quota

  for (let page = 0; page < maxPages; page++) {
    const params: Record<string, string | number | boolean> = {
      part: 'contentDetails',
      playlistId: uploadsPlaylistId,
      maxResults: 50,
    };
    if (pageToken) {
      params.pageToken = pageToken;
    }

    const plRes: PlaylistItemsResponse | null = await ytGet<PlaylistItemsResponse>(
      'playlistItems',
      params,
      apiKey
    );

    const ids = (plRes?.items || []).map((i) => i.contentDetails.videoId).filter(Boolean);
    allVideoIds.push(...ids);

    if (!plRes?.nextPageToken || ids.length === 0) {
      break;
    }
    pageToken = plRes.nextPageToken;
  }

  const rawVideos: RawVideoItem[] = [];
  if (allVideoIds.length > 0) {
    interface VideosResponse {
      items?: Array<{
        snippet: { title: string; description?: string; publishedAt: string };
        contentDetails: { duration: string };
      }>;
    }

    // Fetch video details in chunks of 50 (maximum allowed by YouTube API per request)
    const chunkSize = 50;
    for (let i = 0; i < allVideoIds.length; i += chunkSize) {
      const chunk = allVideoIds.slice(i, i + chunkSize);
      const vidsRes = await ytGet<VideosResponse>(
        'videos',
        { part: 'snippet,contentDetails', id: chunk.join(',') },
        apiKey
      );

      const mapped = (vidsRes?.items || []).map((v) => ({
        title: v.snippet.title || '',
        desc: (v.snippet.description || '').slice(0, 1500),
        published: v.snippet.publishedAt,
        seconds: parseIsoDuration(v.contentDetails.duration),
      }));
      rawVideos.push(...mapped);
    }
  }

  let playlists: string[] | undefined;
  if (includePlaylists) {
    interface PlaylistsResponse {
      items?: Array<{ snippet: { title: string } }>;
    }
    const plsRes = await ytGet<PlaylistsResponse>(
      'playlists',
      { part: 'snippet', channelId, maxResults: 50 },
      apiKey
    );
    playlists = (plsRes?.items || []).map((p) => p.snippet.title);
  }

  return {
    channelId,
    title: ch.snippet.title || '',
    description: ch.snippet.description || '',
    country: ch.snippet.country || '',
    subs,
    videoCount,
    videos: rawVideos,
    playlists,
  };
}

/**
 * Calculates share of video titles containing repeated series tags
 */
function calculateBrandedShare(titles: string[]): number {
  if (titles.length === 0) return 0;
  const segments: Set<string>[] = [];

  for (const t of titles) {
    const parts = t.split(/\s[|\-–—]\s|:\s/).map((p) => p.trim().toLowerCase()).filter(Boolean);
    if (parts.length > 1) {
      segments.push(new Set([parts[0], parts[parts.length - 1]]));
    } else {
      segments.push(new Set());
    }
  }

  const counts: Record<string, number> = {};
  for (const seg of segments) {
    for (const s of seg) {
      if (s.length >= 3 && s.length <= 60) {
        counts[s] = (counts[s] || 0) + 1;
      }
    }
  }

  let maxCount = 0;
  for (const count of Object.values(counts)) {
    if (count > maxCount) maxCount = count;
  }

  return maxCount >= 3 ? maxCount / titles.length : 0.0;
}

/**
 * Calculates upload cadence label and regularity
 */
function calculateCadence(dates: Date[]): { label: string; regular: boolean } {
  if (dates.length < 3) {
    return { label: 'unknown', regular: false };
  }
  const sorted = [...dates].sort((a, b) => a.getTime() - b.getTime());
  const gaps: number[] = [];
  for (let i = 0; i < sorted.length - 1; i++) {
    gaps.push((sorted[i + 1].getTime() - sorted[i].getTime()) / (1000 * 86400));
  }

  const sortedGaps = [...gaps].sort((a, b) => a - b);
  const mid = Math.floor(sortedGaps.length / 2);
  const median = sortedGaps.length % 2 === 0 ? (sortedGaps[mid - 1] + sortedGaps[mid]) / 2 : sortedGaps[mid];

  const mean = gaps.reduce((acc, v) => acc + v, 0) / gaps.length;
  const variance = gaps.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / gaps.length;
  const stdDev = Math.sqrt(variance);
  const cv = mean > 0 ? stdDev / mean : 9;

  let label = 'sporadic';
  if (median < 3) label = 'multiple/week';
  else if (median <= 9) label = 'weekly';
  else if (median <= 18) label = 'biweekly';
  else if (median <= 40) label = 'monthly';

  const regular = median >= 3 && median <= 18 && cv < 1.0;
  return { label, regular };
}

/**
 * Main Classifier Rule Engine
 */
export function classifyChannel(data: RawChannelData): YtClassificationResult {
  if (data.error) {
    return {
      channelId: data.channelId,
      tier: '',
      verdict: 'unresolved',
      score: 0,
      reasons: data.error,
      medianMinutes: 0,
      pct20MinPlus: 0,
      pct40MinPlus: 0,
      uploadRhythm: 'unknown',
      daysSinceLastUpload: 0,
      uploadsLast30d: 0,
      subscribers: 0,
      classifiedAt: new Date().toISOString(),
    };
  }

  const total = data.videos.length;
  const vids = data.videos.filter((v) => v.seconds > SHORT_SECONDS && !NOISE_TITLE.test(v.title));

  const allVids = data.videos || [];
  const totalShorts = allVids.filter((v) => v.seconds <= SHORT_SECONDS).length;
  const totalLong = allVids.filter((v) => v.seconds > SHORT_SECONDS).length;

  if (vids.length === 0) {
    const verdict: YtVerdict = total > 0 ? 'shorts_only' : 'no_videos';
    return {
      channelId: data.channelId,
      tier: 'C',
      verdict,
      score: 0,
      reasons: total > 0 ? 'Only Shorts published' : 'No videos found',
      medianMinutes: 0,
      pct20MinPlus: 0,
      pct40MinPlus: 0,
      uploadRhythm: 'unknown',
      daysSinceLastUpload: 0,
      uploadsLast30d: 0,
      subscribers: data.subs,
      videoCount: data.videoCount ?? total,
      totalVideos: data.videoCount ?? total,
      longVideoCount: totalLong,
      shortVideoCount: totalShorts,
      longCount: totalLong,
      shortCount: totalShorts,
      country: data.country,
      classifiedAt: new Date().toISOString(),
    };
  }

  const n = vids.length;
  const secs = vids.map((v) => v.seconds);
  const pctLong = secs.filter((s) => s >= LONG_MIN).length / n;
  const pctVLong = secs.filter((s) => s >= VERY_LONG_MIN).length / n;

  const sortedSecs = [...secs].sort((a, b) => a - b);
  const midSec = Math.floor(sortedSecs.length / 2);
  const medianSec = sortedSecs.length % 2 === 0 ? (sortedSecs[midSec - 1] + sortedSecs[midSec]) / 2 : sortedSecs[midSec];
  const medianMin = medianSec / 60;

  const meanSec = secs.reduce((acc, v) => acc + v, 0) / n;
  const varSec = secs.reduce((acc, v) => acc + Math.pow(v - meanSec, 2), 0) / n;
  const durCv = n > 2 && meanSec > 0 ? Math.sqrt(varSec) / meanSec : 9;

  const nameBio = CHANNEL_POD.test(data.title + ' ' + data.description);
  const plPod = (data.playlists || []).some((t) => PLAYLIST_POD.test(t));
  const podTitles = vids.filter((v) => PODCAST_WORD.test(v.title)).length / n;
  const epTitles = vids.filter((v) => EP_TITLE.test(v.title)).length / n;
  const guestMatches = vids.filter((v) => {
    if (GUEST_TITLE.test(v.title)) return true;
    const match = v.title.match(GUEST_NAME);
    if (!match) return false;
    const matchedText = match[0];
    return !NON_PERSON_TERMS.test(matchedText);
  });
  const guestTitles = guestMatches.length / n;
  const descPhr = vids.filter((v) => DESC_PHRASES.test(v.desc)).length / n;
  const podLinks = vids.filter((v) => PODCAST_LINKS.test(v.desc)).length / n;
  const stamps = vids.filter((v) => (v.desc.match(TIMESTAMPS) || []).length >= 3).length / n;
  const webinarWords = vids.filter((v) => WEBINAR_WORDS.test(v.title)).length / n;
  const tutorialWords = vids.filter((v) => TUTORIAL_OR_SOLO.test(v.title)).length / n;
  const branded = calculateBrandedShare(vids.map((v) => v.title));

  const now = new Date();
  const dates = vids.map((v) => new Date(v.published));
  const { label: cadLabel, regular } = calculateCadence(dates);
  const consistent = durCv < 0.5;

  const signals: Array<[string, number]> = [
    ['name/bio says podcast or show', nameBio ? 3 : 0],
    ['podcast/episodes playlist', plPod ? 2.5 : 0],
    ["'podcast' in titles", 3.5 * Math.min(podTitles * 3, 1)],
    ['episode-numbered titles', 2.5 * Math.min(epTitles * 2, 1)],
    ['guest-style interview titles', 3.5 * Math.min(guestTitles * 2, 1)],
    ['episode/guest phrases in descriptions', 3 * Math.min(descPhr * 2, 1)],
    ['Spotify/Apple/podcast-host links', 3 * Math.min(podLinks * 2, 1)],
    ['timestamps in descriptions', 1 * stamps],
    ['recurring series tag in titles', 1.5 * Math.min(branded * 2, 1)],
    ['regular upload rhythm', regular ? 1 : 0],
    ['consistent episode length', consistent ? 1 : 0],
    ['40+ min episodes', 1.5 * pctVLong],
  ];

  const podcastScore = signals.reduce((acc, [, w]) => acc + w, 0);
  const activeReasons = signals.filter(([, w]) => w >= 1).map(([name]) => name);

  const longCount = vids.filter((v) => v.seconds >= LONG_MIN).length;
  const hasInterviewOrGuestContent = guestTitles > 0 || podTitles > 0 || descPhr > 0 || epTitles > 0 || podLinks > 0 || nameBio;

  // Explicit podcast indicators: actual podcast words, confirmed guest interviews, host bios, or podcast platform links
  const hasGuestInterviews = guestMatches.length >= 1;
  const hasExplicitPodcastEvidence = (
    podTitles > 0 ||
    podLinks > 0 ||
    nameBio ||
    hasGuestInterviews
  );

  let verdict: YtVerdict = 'other';
  if (hasExplicitPodcastEvidence && (podcastScore >= 2.5 || podTitles > 0 || podLinks > 0 || hasGuestInterviews)) {
    verdict = 'podcast';
  } else if (hasInterviewOrGuestContent && (podcastScore >= 2.0 || plPod || pctLong >= 0.2)) {
    verdict = 'podcast_mixed';
  } else if (webinarWords > 0 && !tutorialWords) {
    verdict = 'webinar_series';
    activeReasons.push('webinar/panel/masterclass titles');
  } else if (pctLong >= 0.25 || longCount >= 1) {
    verdict = 'long_form';
  } else {
    verdict = 'other';
  }

  let tier: YtTier = 'C';
  // Tier A: Must have explicit podcast / guest interview show evidence
  if (verdict === 'podcast' && hasExplicitPodcastEvidence) {
    tier = 'A';
    verdict = 'podcast';
  } else if (
    verdict === 'podcast_mixed' ||
    (verdict === 'webinar_series' && !tutorialWords) ||
    (verdict === 'long_form' && hasInterviewOrGuestContent && !tutorialWords)
  ) {
    tier = 'B';
  } else {
    // Solo presentations, tech tutorials, setup demos, or channels without podcast/guest formats are Tier C
    tier = 'C';
  }

  const latestDate = new Date(Math.max(...dates.map((d) => d.getTime())));
  const daysSinceUpload = Math.max(0, Math.floor((now.getTime() - latestDate.getTime()) / (1000 * 86400)));
  const uploadsLast30d = dates.filter((d) => (now.getTime() - d.getTime()) / (1000 * 86400) <= 30).length;

  return {
    channelId: data.channelId,
    tier,
    verdict,
    score: Math.round(podcastScore * 10) / 10,
    reasons: activeReasons.join('; '),
    medianMinutes: Math.round(medianMin * 10) / 10,
    pct20MinPlus: Math.round(pctLong * 100) / 100,
    pct40MinPlus: Math.round(pctVLong * 100) / 100,
    uploadRhythm: cadLabel,
    daysSinceLastUpload: daysSinceUpload,
    uploadsLast30d,
    subscribers: data.subs,
    videoCount: data.videoCount ?? (data.videos ? data.videos.length : 0),
    totalVideos: data.videoCount ?? (data.videos ? data.videos.length : 0),
    longVideoCount: totalLong,
    shortVideoCount: totalShorts,
    longCount: totalLong,
    shortCount: totalShorts,
    country: data.country,
    sampleTitles: vids.slice(0, 3).map((v) => v.title).join(' || '),
    classifiedAt: new Date().toISOString(),
  };
}
