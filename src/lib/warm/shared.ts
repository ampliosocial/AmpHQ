/**
 * Warm Leads: named lists of YouTube Radar channels that the team (or Claude's YT Sorting Review) rates
 * Good, Bad or Skip, with notes and a Prime POC. The rules here follow Feelz Bot (app/api/endpoints/research.py)
 * so the review skill works the same way on both.
 */

export type WarmRating = 'good' | 'bad' | 'skip';
export const RATINGS: { value: WarmRating; label: string; short: string }[] = [
  { value: 'good', label: 'Good', short: 'G' },
  { value: 'bad', label: 'Bad', short: 'B' },
  { value: 'skip', label: 'Skip', short: 'S' },
];

/** The old single Warm list (before Warm had named sets); renamed to a normal set the first time Warm opens. */
export const WARM_POOL_NAME = '__warm_pool__';

/** A Warm set: a named group of Radar channels for Good, Bad or Skip review. */
export interface WarmList {
  id: string;
  name: string;
  created_at: string;
  created_by: string | null;
  created_by_name: string;
  /** Empty: everyone on the team can open it. */
  allowed_user_ids: string[];
  /** Names of the people in allowed_user_ids. */
  access_names: string[];
  /** The person who made it, or a super admin. */
  can_manage: boolean;
  leads: number;
  good: number;
  bad: number;
  skip: number;
  a: number;
  b: number;
  c: number;
}

export interface TeamMember {
  id: string;
  name: string;
}

export interface WarmLead {
  id: string;
  list_id: string;
  position: number;
  name: string;
  company: string;
  kind: string;
  tier: string;
  format: string;
  score: number | null;
  country: string;
  subscribers: number | null;
  total_videos: number | null;
  long_n: number | null;
  shorts_n: number | null;
  median_minutes: number | null;
  rhythm: string;
  latest_days: number | null;
  youtube: string;
  website: string;
  linkedin: string;
  email: string;
  rating: WarmRating | '';
  notes: string;
  prime_poc: string;
  email_status: string;
  stage: string;
  moved_set_id: string | null;
}

export const WARM_LEAD_COLUMNS = [
  'id', 'list_id', 'position', 'name', 'company', 'kind', 'tier', 'format', 'score', 'country', 'subscribers', 'total_videos',
  'long_n', 'shorts_n', 'median_minutes', 'rhythm', 'latest_days', 'youtube', 'website', 'linkedin', 'email', 'rating', 'notes',
  'prime_poc', 'email_status', 'stage', 'moved_set_id',
].join(', ');

/** "Good", "g", "GOOD " -> 'good'; anything else -> null. */
export function cleanRating(v: unknown): WarmRating | null {
  const s = String(v ?? '').trim().toLowerCase();
  if (s === 'good' || s === 'g') return 'good';
  if (s === 'bad' || s === 'b') return 'bad';
  if (s === 'skip' || s === 's') return 'skip';
  return null;
}

/** What a Good lead's notes need so the email writer has real facts (same list as Feelz Bot). */
export const REQUIRED_FOR_GOOD = [
  'CHANNEL TYPE:', 'PRIME POC ROLE:', 'CONTENT RHYTHM', 'THUMBNAILS', 'POST-PRODUCTION', 'MAIL ANGLE',
  "What's working:", 'Best episode:', 'Specific point:', 'Lead service:', 'Second service:', 'Angles:',
  'Audit:', 'Best offer:', 'Second offer:', 'Appreciation:', 'Segment:', 'Loom or audit:',
];

const BEST_EPISODE_MAX_DAYS = 90;
const UNIT_DAYS: Record<string, number> = { hour: 0, day: 1, week: 7, month: 30, year: 365 };

/** Days since the "Best episode" was posted, read from "... N days ago". Null when no age is written. */
export function bestEpisodeAge(notes: string): number | null {
  const m = (notes || '').match(/Best episode:([^\n]*)/i);
  if (!m) return null;
  const a = m[1].match(/(\d+|an?|one)\s*(hour|day|week|month|year)s?\s+ago/i);
  if (!a) return null;
  const n = ['a', 'an', 'one'].includes(a[1].toLowerCase()) ? 1 : Number(a[1]);
  return n * UNIT_DAYS[a[2].toLowerCase()];
}

/** What a saved lead still lacks, as the review's save call reports it. */
export function missingFor(l: { rating: string; notes: string; prime_poc: string }): string[] {
  const notes = l.notes || '';
  const out: string[] = [];
  if (l.rating === 'good') {
    for (const s of REQUIRED_FOR_GOOD) if (!notes.includes(s)) out.push(s.replace(/:$/, ''));
    if (!parsePocs(l.prime_poc).length) out.push('Prime POC');
    if (notes.includes('Best episode:')) {
      const age = bestEpisodeAge(notes);
      if (age === null) out.push("Best episode age (write 'N days ago')");
      else if (age > BEST_EPISODE_MAX_DAYS) out.push(`Best episode is ${age} days old (pick one from the last 15 uploads)`);
    }
  }
  if ((l.rating === 'bad' || l.rating === 'skip') && !notes.trim()) out.push('WHY note (every Bad or Skip lead says why)');
  return out;
}

/** "Jane Doe – Founder; Sam Ortiz – CMO" -> [{name, title}] (dash, en dash or comma between name and title). */
export function parsePocs(v: string): { name: string; title: string }[] {
  return (v || '')
    .split(/[;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const m = s.match(/^(.+?)\s+[–—-]\s+(.+)$/) || s.match(/^(.+?),\s*(.+)$/);
      return m ? { name: m[1].trim(), title: m[2].trim() } : { name: s, title: '' };
    })
    .filter((p) => p.name && !/^none$/i.test(p.name));
}

/** The notes a Good lead takes into a Lead Set: a PEOPLE line (what the Prime POC column reads), then the review notes. */
export function leadSetNotes(l: { prime_poc: string; notes: string }): string {
  const people = parsePocs(l.prime_poc)
    .map((p) => (p.title ? `${p.name} – ${p.title}` : p.name))
    .join('; ');
  return [people ? `PEOPLE: ${people}` : '', (l.notes || '').trim()].filter(Boolean).join('\n\n');
}

/* ── Paste research ─────────────────────────────────────────────────────────── */

export const MAX_PASTE_ROWS = 2000;

/** A small CSV reader: quoted cells may hold commas and line breaks ("" is a quote). */
export function readDelimited(text: string, delim: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += ch;
      continue;
    }
    if (ch === '"' && cell.trim() === '') {
      quoted = true;
      cell = '';
    } else if (ch === delim) {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  row.push(cell);
  rows.push(row);
  return rows;
}

const COLS: Record<string, RegExp> = {
  website: /^(website|site|domain|url|web|company website|website url)$/,
  company: /^(company|company name|name|business|organization)$/,
  notes: /^(notes?|mail angle|angle|notes? and mail angle|notes? & mail angle|observations?|research)$/,
  prime_poc: /^(prime poc|poc|pocs|prime pocs|contact|contacts|people|decision makers?)$/,
  rating: /^(rating|rate|verdict|potential)$/,
};
const ORDER = ['website', 'notes', 'prime_poc', 'rating'];
const normHead = (h: string) => (h || '').toLowerCase().replace(/[^a-z0-9& ]+/g, ' ').replace(/\s+/g, ' ').trim();

export interface PasteRow {
  website: string;
  company: string;
  notes: string;
  prime_poc: string;
  rating: string;
}

/** Rows of {website, company, notes, prime_poc, rating}. Tabs (from a sheet) or commas; the header row is optional. */
export function parsePaste(text: string): PasteRow[] {
  const t = (text || '').replace(/^﻿/, '').trim();
  if (!t) return [];
  const first = t.split(/\r?\n/)[0];
  const delim = first.includes('\t') ? '\t' : (first.match(/\|/g) || []).length >= 2 && !first.includes(',') ? '|' : ',';
  const rows = readDelimited(t, delim)
    .map((r) => r.map((c) => c.trim()))
    .filter((r) => r.some(Boolean));
  if (!rows.length) return [];
  const head = rows[0].map(normHead);
  let mapping: Record<number, string> = {};
  head.forEach((h, i) => {
    for (const [key, rx] of Object.entries(COLS)) {
      if (rx.test(h) && !Object.values(mapping).includes(key)) {
        mapping[i] = key;
        break;
      }
    }
  });
  let body = rows.slice(1);
  if (!Object.values(mapping).some((k) => k === 'website' || k === 'company')) {
    mapping = Object.fromEntries(ORDER.map((k, i) => [i, k]));
    body = rows;
  }
  const out: PasteRow[] = [];
  for (const r of body.slice(0, MAX_PASTE_ROWS)) {
    const rec: PasteRow = { website: '', company: '', notes: '', prime_poc: '', rating: '' };
    for (const [i, key] of Object.entries(mapping)) {
      const v = r[Number(i)];
      if (v !== undefined) rec[key as keyof PasteRow] = v;
    }
    if (rec.website || rec.company) out.push(rec);
  }
  return out;
}

/** "https://www.Acme.com/about" -> "acme.com" */
export function domainOf(value: string): string {
  let v = (value || '').trim().toLowerCase().replace(/^[a-z]+:\/\//, '');
  v = v.split('/')[0].split('?')[0].split('#')[0];
  v = v.split('@').pop()!.split(':')[0];
  return v.startsWith('www.') ? v.slice(4) : v;
}

/** "The Acme Group, LLC" -> "acme" */
export function companyKey(value: string): string {
  return (value || '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\b(inc|llc|ltd|limited|co|corp|corporation|company|group|the|pllc|lp)\b/g, ' ')
    .replace(/\s+/g, '');
}

export type PasteResult = 'update' | 'same' | 'no_match';
export interface PastePreviewRow {
  key: string;
  lead_id?: string;
  company?: string;
  notes: string;
  prime_poc: string;
  rating: WarmRating | null;
  result: PasteResult;
  fields: ('notes' | 'prime_poc' | 'rating')[];
  warning?: string;
}

type Matchable = Pick<WarmLead, 'id' | 'name' | 'company' | 'website' | 'notes' | 'prime_poc' | 'rating'>;

/**
 * Matches pasted rows to the list's leads by website domain, then company name. Without `replace`,
 * only empty fields are filled. Returns one preview row per pasted row, and the changes to save.
 */
export function matchPaste(rows: PasteRow[], leads: Matchable[], replace: boolean) {
  const byDomain = new Map<string, Matchable>();
  const byName = new Map<string, Matchable>();
  for (const l of leads) {
    const d = domainOf(l.website);
    if (d && !byDomain.has(d)) byDomain.set(d, l);
    for (const n of [l.company, l.name]) {
      const k = companyKey(n);
      if (k && !byName.has(k)) byName.set(k, l);
    }
  }
  const preview: PastePreviewRow[] = [];
  const changes = new Map<string, { notes?: string; prime_poc?: string; rating?: WarmRating }>();
  for (const r of rows) {
    const d = r.website ? domainOf(r.website) : '';
    let hit = d ? byDomain.get(d) : undefined;
    if (!hit && r.company) hit = byName.get(companyKey(r.company));
    if (!hit && r.website && !r.website.includes('.')) hit = byName.get(companyKey(r.website));
    const rating = cleanRating(r.rating);
    const base = { key: r.website || r.company, notes: r.notes, prime_poc: r.prime_poc, rating };
    if (!hit) {
      preview.push({ ...base, result: 'no_match', fields: [] });
      continue;
    }
    const change: { notes?: string; prime_poc?: string; rating?: WarmRating } = { ...(changes.get(hit.id) || {}) };
    if (r.notes && (replace || !hit.notes) && r.notes.trim() !== (hit.notes || '').trim()) change.notes = r.notes;
    if (r.prime_poc && parsePocs(r.prime_poc).length && (replace || !hit.prime_poc) && r.prime_poc.trim() !== (hit.prime_poc || '').trim()) {
      change.prime_poc = r.prime_poc;
    }
    if (rating && (replace || !hit.rating) && rating !== hit.rating) change.rating = rating;
    const fields = (['notes', 'prime_poc', 'rating'] as const).filter((f) => change[f] !== undefined);
    if (fields.length) changes.set(hit.id, change);
    preview.push({
      ...base,
      lead_id: hit.id,
      company: hit.company || hit.name,
      result: fields.length ? 'update' : 'same',
      fields: [...fields],
      warning: r.rating.trim() && !rating ? `Rating "${r.rating}" is not Good, Bad or Skip, so it was left out` : undefined,
    });
  }
  return { preview, changes };
}

/** A Warm set as Excel rows: one row per channel, with the review (rating, Prime POC, notes). */
export const WARM_EXPORT_HEADINGS = ['Channel', 'Company', 'Tier', 'Format', 'Country', 'Subscribers', 'Website', 'YouTube', 'LinkedIn', 'Email', 'Rating', 'Prime POC', 'Notes', 'Stage'];
export const WARM_EXPORT_WIDTHS = [28, 28, 6, 14, 10, 12, 30, 36, 36, 28, 8, 36, 60, 10];
export function warmExportRows(leads: WarmLead[]): (string | number)[][] {
  return [...leads]
    .sort((a, b) => a.position - b.position)
    .map((l) => [
      l.name, l.company, l.tier, l.format, l.country, l.subscribers ?? '', l.website, l.youtube, l.linkedin, l.email,
      l.rating ? l.rating[0].toUpperCase() + l.rating.slice(1) : '', l.prime_poc, l.notes, l.moved_set_id ? 'In Contacts' : l.stage,
    ]);
}
