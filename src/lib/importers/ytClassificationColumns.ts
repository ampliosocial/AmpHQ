import type { YtClassificationResult, YtTier, YtVerdict } from '@/types/crm';

/**
 * Reads a lead's YouTube classification from the columns of an imported sheet (the local classification bot's
 * output), so a Sorting library upload arrives already classified: tier, verdict, subscribers, video counts,
 * upload rhythm and the rest. Header names are matched loosely ("Sub Count", "subscribers" and "subs" all work).
 */

const norm = (h: unknown) =>
  String(h ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

const NAMES = {
  tier: ['tier', 'yt_tier', 'classification', 'yt_classification', 'classification_tier', 'channel_tier', 'class', 'yt_class'],
  verdict: ['verdict', 'yt_verdict', 'classification_verdict', 'channel_verdict'],
  channelId: ['channel_id', 'yt_channel_id', 'youtube_channel_id'],
  score: ['score', 'podcast_score', 'yt_score', 'classification_score'],
  reasons: ['reasons', 'reason', 'classification_reasons', 'yt_reasons', 'why_this_tier', 'why', 'logic'],
  medianMinutes: ['median_minutes', 'median_length_min', 'median_video_length_min', 'median_duration_minutes', 'median_length_minutes', 'median_min', 'median_length', 'typical_length_min', 'typical_length', 'typical_length_minutes'],
  pct20MinPlus: ['pct_20min_plus', 'pct20minplus', 'pct_long', 'pct_long_videos', 'share_long'],
  pct40MinPlus: ['pct_40min_plus', 'pct40minplus', 'pct_very_long'],
  uploadRhythm: ['upload_rhythm', 'cadence', 'upload_cadence', 'rhythm', 'upload_frequency'],
  daysSinceLastUpload: ['days_since_last_upload', 'last_upload_days', 'days_since_upload', 'days_since_last_video'],
  uploadsLast30d: ['uploads_last_30d', 'uploads_last_30_days', 'uploads_30d', 'uploads_in_last_30_days'],
  subscribers: ['subscribers', 'subscriber_count', 'subs', 'sub_count', 'subs_count', 'yt_subscribers', 'channel_subscribers'],
  videoCount: ['video_count', 'total_videos', 'videos', 'yt_videos', 'total_video_count', 'videos_count'],
  longVideoCount: ['long_video_count', 'long_videos', 'long_count', 'longs', 'long_form_videos', 'long_form_video_count'],
  shortVideoCount: ['short_video_count', 'short_videos', 'shorts', 'short_count', 'shorts_count', 'short_form_videos', 'short_form_video_count'],
  country: ['yt_country', 'channel_country'],
  sampleTitles: ['sample_titles', 'recent_titles', 'sample_video_titles', 'latest_titles', 'latest_video_title'],
  lastUpload: ['last_upload', 'latest_video', 'last_video_date', 'last_upload_date'],
  classifiedAt: ['classified_at', 'classification_date', 'last_classified', 'classified_on'],
} as const;

/** "Tier A Podcast", "a", "TIER_B", "Long Form" -> 'A' | 'B' | 'C'; unclassified or unreadable -> ''. */
export function normalizeTier(value: unknown): YtTier {
  const t = String(value ?? '').trim().toLowerCase();
  if (!t || /^(unclassified|unknown|n\/a|none|null|-|—)$/.test(t)) return '';
  const m = t.match(/^(?:tier[\s_-]*)?([abc])(?=$|[\s_:.\-–—)])/);
  if (m) return m[1].toUpperCase() as YtTier;
  if (/podcast/.test(t)) return 'A';
  if (/long[\s_-]*form/.test(t)) return 'B';
  if (/others?\b|solo|shorts?/.test(t)) return 'C';
  return '';
}

const VERDICTS: YtVerdict[] = ['podcast', 'podcast_mixed', 'webinar_series', 'long_form', 'other', 'shorts_only', 'no_videos', 'unresolved'];

function normalizeVerdict(value: unknown): YtVerdict | null {
  const v = norm(value);
  if (!v) return null;
  if ((VERDICTS as string[]).includes(v)) return v as YtVerdict;
  if (/mixed/.test(v) && /podcast/.test(v)) return 'podcast_mixed';
  if (/webinar/.test(v)) return 'webinar_series';
  if (/long/.test(v)) return 'long_form';
  if (/shorts?_only/.test(v)) return 'shorts_only';
  if (/no_videos?/.test(v)) return 'no_videos';
  if (/podcast/.test(v)) return 'podcast';
  return null;
}

/** "12,345" -> 12345, "12.3K" -> 12300, "1.2M" -> 1200000, "45%" -> 45; anything else -> undefined. */
export function parseCount(value: unknown): number | undefined {
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
  const t = String(value ?? '').replace(/[,\s]/g, '').replace(/%$/, '');
  const m = t.match(/^(-?\d+(?:\.\d+)?)([kKmM]?)$/);
  if (!m) return undefined;
  const n = parseFloat(m[1]) * (m[2] ? (m[2].toLowerCase() === 'k' ? 1e3 : 1e6) : 1);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : undefined;
}

/**
 * Days since a "last upload" cell: "3 days ago", "2 weeks ago", "yesterday", a plain number of days,
 * an Excel date serial, or a date. Undefined when it can't be read.
 */
export function daysSince(value: unknown, now = Date.now()): number | undefined {
  const t = String(value ?? '').trim().toLowerCase();
  if (!t || /^(n\/a|none|null|-|—)$/.test(t)) return undefined;
  if (/^(today|just now|now)/.test(t)) return 0;
  if (/^yesterday/.test(t)) return 1;
  const ago = t.match(/(\d+)\s*(second|minute|hour|day|week|month|year)s?\s*ago/);
  if (ago) {
    const n = Number(ago[1]);
    return { second: 0, minute: 0, hour: 0, day: n, week: n * 7, month: n * 30, year: n * 365 }[ago[2] as 'day'];
  }
  if (/^\d+(\.\d+)?$/.test(t)) {
    const n = Number(t);
    if (n > 20000) return Math.max(0, Math.floor((now - (Date.UTC(1899, 11, 30) + n * 864e5)) / 864e5)); // Excel date
    return Math.max(0, Math.round(n));
  }
  const d = Date.parse(String(value));
  return Number.isNaN(d) ? undefined : Math.max(0, Math.floor((now - d) / 864e5));
}

export function readYtClassification(
  headers: ReadonlyArray<unknown>,
  row: ReadonlyArray<unknown>
): YtClassificationResult | undefined {
  const index = new Map<string, number>();
  headers.forEach((h, i) => {
    const key = norm(h);
    if (key && !index.has(key)) index.set(key, i);
  });
  const text = (names: readonly string[]) => {
    for (const n of names) {
      const i = index.get(n);
      const v = i === undefined ? '' : String(row[i] ?? '').trim();
      if (v && !/^(n\/a|none|null|-|—)$/i.test(v)) return v;
    }
    return '';
  };
  const num = (names: readonly string[]) => {
    const t = text(names);
    return t ? parseCount(t) : undefined;
  };

  const tier = normalizeTier(text(NAMES.tier));
  const subscribers = num(NAMES.subscribers);
  const total = num(NAMES.videoCount);
  const long = num(NAMES.longVideoCount);
  const short = num(NAMES.shortVideoCount);
  if (!tier && subscribers === undefined && total === undefined && long === undefined && short === undefined) return undefined;

  const fraction = (n: number | undefined) => (n === undefined ? 0 : n > 1 ? Math.round(n) / 100 : n);
  const verdict = normalizeVerdict(text(NAMES.verdict)) ?? (tier === 'A' ? 'podcast' : tier === 'B' ? 'long_form' : tier === 'C' ? 'other' : 'unresolved');
  const sample = text(NAMES.sampleTitles);

  return {
    channelId: text(NAMES.channelId),
    tier,
    verdict,
    score: num(NAMES.score) ?? 0,
    reasons: text(NAMES.reasons),
    medianMinutes: num(NAMES.medianMinutes) ?? 0,
    pct20MinPlus: fraction(num(NAMES.pct20MinPlus)),
    pct40MinPlus: fraction(num(NAMES.pct40MinPlus)),
    uploadRhythm: text(NAMES.uploadRhythm) || 'unknown',
    daysSinceLastUpload: num(NAMES.daysSinceLastUpload) ?? daysSince(text(NAMES.lastUpload)) ?? 0,
    uploadsLast30d: num(NAMES.uploadsLast30d) ?? 0,
    // Left unset when the sheet has no subscriber column, so the table shows "—" (or its other fallback) rather than 0
    subscribers: subscribers as number,
    videoCount: total ?? (long !== undefined || short !== undefined ? (long ?? 0) + (short ?? 0) : undefined),
    totalVideos: total ?? (long !== undefined || short !== undefined ? (long ?? 0) + (short ?? 0) : undefined),
    longVideoCount: long,
    shortVideoCount: short,
    longCount: long,
    shortCount: short,
    country: text(NAMES.country) || undefined,
    sampleTitles: sample || undefined,
    classifiedAt: text(NAMES.classifiedAt) || new Date().toISOString(),
  };
}
