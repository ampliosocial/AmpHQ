import type { RadarExtra, RadarInput } from './shared';

/**
 * Reads the Feelz Bot YouTube Radar export (app/services/radar/export.py in Feelz Bot): a heading row
 * with these exact names, then one row per channel. Unknown columns are ignored; a missing column is empty.
 */
const H = {
  name: 'Channel name',
  company: 'Company (from website)',
  kind: 'Channel type',
  url: 'Channel link',
  tier: 'Tier',
  score: 'Score',
  format: 'Format',
  country: 'Country',
  subscribers: 'Subscribers',
  total_videos: 'Total videos uploaded',
  long_n: 'Recent long-form videos',
  shorts_n: 'Recent Shorts',
  shorts_share: 'Shorts share',
  median_minutes: 'Average length (min)',
  rhythm: 'Upload rhythm',
  last_upload: 'Last upload',
  last_upload_date: 'Last upload date',
  latest_title: 'Latest video',
  latest_url: 'Latest video link',
  website: 'Website',
  linkedin: 'LinkedIn',
  email: 'Email',
  why_it_fits: 'Why it fits',
  watch_out: 'Watch out',
  about: 'About the channel',
  found_by: 'Found by search',
  first_found: 'First found',
} as const;

const norm = (s: unknown) => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ');

const text = (v: unknown, max = 2000): string => {
  if (v === null || v === undefined) return '';
  const s = String(v).trim();
  return s.length > max ? s.slice(0, max) : s;
};

const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const n = Number(String(v).replace(/[,\s]/g, ''));
  return Number.isFinite(n) ? n : null;
};

const int = (v: unknown): number | null => {
  const n = num(v);
  return n === null ? null : Math.round(n);
};

/** Only web links are kept: they become clickable for the whole team. */
export const safeUrl = (v: unknown): string => {
  const s = text(v, 600);
  if (!s) return '';
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(s) ? s : `https://${s}`;
  try {
    const u = new URL(withScheme);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.toString().replace(/\/$/, '') : '';
  } catch {
    return '';
  }
};

const EMAIL = /^[^\s@<>()"',;:]+@[^\s@<>()"',;:]+\.[a-z]{2,}$/i;
const email = (v: unknown) => {
  const s = text(v, 200).replace(/^mailto:/i, '');
  return EMAIL.test(s) ? s : '';
};

/** One row per channel: the link without "www.", a trailing slash, query or /videos, /shorts, /streams tab. */
export function channelKey(url: string): string {
  try {
    const u = new URL(url);
    const host = u.hostname.toLowerCase().replace(/^(www|m)\./, '');
    const path = decodeURIComponent(u.pathname)
      .replace(/\/(videos|shorts|streams|featured|playlists|about|podcasts)\/?$/i, '')
      .replace(/\/+$/, '')
      .toLowerCase();
    return `${host}${path}`;
  } catch {
    return url.trim().toLowerCase();
  }
}

/** "Today" -> 0, "Yesterday" -> 1, "3 days ago" -> 3, "2 months ago" -> 61. */
export function daysFromAgo(v: unknown): number | null {
  const s = norm(v);
  if (!s) return null;
  if (s === 'today') return 0;
  if (s === 'yesterday') return 1;
  const m = s.match(/^(\d+)\s+(day|days|week|weeks|month|months|year|years)\s+ago$/);
  if (!m) return null;
  const n = Number(m[1]);
  const unit = m[2];
  if (unit.startsWith('day')) return n;
  if (unit.startsWith('week')) return n * 7;
  if (unit.startsWith('month')) return Math.round(n * 30.4);
  return n * 365;
}

const KINDS = new Set(['company', 'creator', 'professional', 'unclear']);
const TIERS = new Set(['A', 'B', 'C']);

export interface ParsedRadar {
  channels: RadarInput[];
  /** Rows left out, with the reason. */
  skipped: number;
  /** True when the heading row looks like the Feelz Bot Radar export. */
  recognised: boolean;
}

/** `rows[0]` is the heading row. */
export function parseRadarRows(rows: unknown[][]): ParsedRadar {
  if (!rows.length) return { channels: [], skipped: 0, recognised: false };
  const head = rows[0].map(norm);
  const col = (h: string) => head.indexOf(norm(h));
  const recognised = col(H.name) >= 0 && col(H.url) >= 0;
  if (!recognised) return { channels: [], skipped: rows.length - 1, recognised: false };

  const at = (row: unknown[], h: string) => {
    const i = col(h);
    return i >= 0 ? row[i] : undefined;
  };

  const byKey = new Map<string, RadarInput>();
  let skipped = 0;
  for (const row of rows.slice(1)) {
    const url = safeUrl(at(row, H.url));
    const name = text(at(row, H.name), 300);
    if (!url || !name) {
      if (row.some((c) => text(c))) skipped++;
      continue;
    }
    const kind = norm(at(row, H.kind));
    const tier = text(at(row, H.tier), 3).toUpperCase();
    const extra: RadarExtra = {
      shorts_share: text(at(row, H.shorts_share), 10),
      last_upload_date: text(at(row, H.last_upload_date), 20),
      latest_title: text(at(row, H.latest_title), 300),
      latest_url: safeUrl(at(row, H.latest_url)),
      why_it_fits: text(at(row, H.why_it_fits)),
      watch_out: text(at(row, H.watch_out)),
      about: text(at(row, H.about)),
      found_by: text(at(row, H.found_by), 300),
      first_found: text(at(row, H.first_found), 20),
    };
    const lastUpload = text(at(row, H.last_upload), 30);
    const ch: RadarInput = {
      channel_key: channelKey(url),
      name,
      company: text(at(row, H.company), 300),
      kind: KINDS.has(kind) ? kind : 'unclear',
      tier: TIERS.has(tier) ? tier : '',
      score: int(at(row, H.score)),
      format: text(at(row, H.format), 60),
      country: text(at(row, H.country), 10),
      subscribers: int(at(row, H.subscribers)),
      total_videos: int(at(row, H.total_videos)),
      long_n: int(at(row, H.long_n)),
      shorts_n: int(at(row, H.shorts_n)),
      median_minutes: num(at(row, H.median_minutes)),
      rhythm: text(at(row, H.rhythm), 40),
      last_upload: lastUpload,
      latest_days: daysFromAgo(lastUpload),
      url,
      website: safeUrl(at(row, H.website)),
      linkedin: safeUrl(at(row, H.linkedin)),
      email: email(at(row, H.email)),
      extra,
    };
    byKey.set(ch.channel_key, ch);   // the same channel twice in one file: the last row wins
  }
  return { channels: [...byKey.values()], skipped, recognised };
}

/** The export's own column order, used to write the Excel back out. */
export const RADAR_EXPORT_HEADINGS = [
  '#', H.name, H.company, H.kind, H.url, H.tier, H.score, H.format, H.country, H.subscribers, H.total_videos, H.long_n,
  H.shorts_n, H.shorts_share, H.median_minutes, H.rhythm, H.last_upload, H.last_upload_date, H.latest_title, H.latest_url,
  H.website, H.linkedin, H.email, H.why_it_fits, H.watch_out, H.about, H.found_by, H.first_found,
];
