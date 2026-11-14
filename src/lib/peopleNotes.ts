import { detectChannelHost, type ChannelHost } from '@/lib/channelHost';

/**
 * The people behind a channel, read from a lead's notes, for the People notes column.
 *
 * New reviews write one line:  PEOPLE: Kison Patel – Founder; Jane Rivera – Co-founder
 * Older notes are read too: the review skill's "HOST: Full name, designation, company" lines, the older
 * "HOST: Founder · Name · confirmed" form, and a founder named anywhere in the note
 * ("Dr. Gurpreet Singh Padda, MD, MBA, founder of …").
 */
export interface NotePerson {
  /** As written, e.g. "Dr. Gurpreet Singh Padda". Empty when the notes give a role but no name. */
  name: string;
  /** Designation, e.g. "Founder". */
  title: string;
  /** For the email search: first name and surname only ("Gurpreet", "Padda"). */
  first: string;
  last: string;
  /** False when the notes don't say who it is ("Name not shown – Founder"). */
  named: boolean;
}

const MAX_PEOPLE = 6;
const PLACEHOLDER_NAME = /^(name not (shown|confirmed|given)|not (shown|confirmed|given)|unknown|n\/a|none|-)$/i;
const CREDENTIAL = /^(md|mba|mhp|mph|phd|dds|dmd|do|dc|cpa|cfa|cfp|esq|jd|rn|np|pa|msc|ms|ma|bsc|bs|ba|pmp|dvm|psyd|edd|lcsw|lpc)$/i;
const ROLE_WORD = /(founder|owner|ceo|president|chief|officer|director|partner|principal|head|manager|vp|vice|chair|host|producer|editor|coach|lead|cmo|coo|cto|cro|cfo)/i;
const PARTICLES = new Set(['de', 'la', 'le', 'van', 'von', 'der', 'den', 'di', 'da', 'del', 'du', 'bin', 'al', 'el', 'st']);
const NOT_A_NAME = /\b(institute|group|inc|llc|ltd|company|corp|podcast|show|media|studios?|network|team|university|college|church|foundation|association|agency|series|channel|chapters?)\b/i;

/** "Gurpreet Singh Padda" -> first "Gurpreet", last "Padda" (middle names dropped; "de la Cruz" kept together). */
function splitName(raw: string): { first: string; last: string } {
  const tokens = raw
    .replace(/^(dr|mr|mrs|ms|prof)\.?\s+/i, '')
    .split(/\s+/)
    .filter(Boolean);
  if (tokens.length === 0) return { first: '', last: '' };
  if (tokens.length === 1) return { first: tokens[0], last: '' };
  let start = tokens.length - 1;
  while (start > 1 && PARTICLES.has(tokens[start - 1].toLowerCase())) start--;
  return { first: tokens[0], last: tokens.slice(start).join(' ') };
}

function tidyTitle(raw: string): string {
  const t = raw.replace(/\s+/g, ' ').replace(/[.;,]+$/, '').trim();
  if (/^co-?founders?$/i.test(t)) return 'Co-founder';
  if (/^founders?$/i.test(t)) return 'Founder';
  if (/^(ceo|cmo|coo|cto|cro|cfo)$/i.test(t)) return t.toUpperCase();
  return t && t === t.toLowerCase() ? t.charAt(0).toUpperCase() + t.slice(1) : t;
}

function makePerson(rawName: string, rawTitle: string): NotePerson {
  const title = tidyTitle(rawTitle);
  // Drop credentials after the name: "Dr. Gurpreet Singh Padda, MD, MBA" -> "Dr. Gurpreet Singh Padda"
  const name = rawName.split(',')[0].replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
  if (!name || PLACEHOLDER_NAME.test(name)) return { name: '', title, first: '', last: '', named: false };
  const { first, last } = splitName(name);
  return { name, title, first, last, named: true };
}

function dedupe(people: NotePerson[]): NotePerson[] {
  const seen = new Set<string>();
  const out: NotePerson[] = [];
  for (const p of people) {
    const key = (p.named ? p.name : `~${p.title}`).toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(p);
    if (out.length >= MAX_PEOPLE) break;
  }
  return out;
}

/** PEOPLE: A – Founder; B – Co-founder   (several PEOPLE lines also work; "PEOPLE: none" means nobody). */
function fromPeopleLines(text: string): NotePerson[] | null {
  const lines = [...text.matchAll(/^\s*PEOPLE\s*:\s*(.*)$/gim)].map((m) => m[1].trim());
  if (lines.length === 0) return null;
  const people: NotePerson[] = [];
  for (const line of lines) {
    if (!line || /^(none|nobody|no one( found)?|n\/a|-)$/i.test(line)) continue;
    for (const entry of line.split(';')) {
      const e = entry.trim();
      if (!e) continue;
      const parts = e.split(/\s+[–—-]\s+/);
      if (parts.length >= 2) people.push(makePerson(parts[0], parts.slice(1).join(' – ')));
      else if (ROLE_WORD.test(e) && e.split(/\s+/).length <= 4) people.push(makePerson('', e));
      else people.push(makePerson(e, ''));
    }
  }
  return dedupe(people);
}

function splitNames(value: string): string[] {
  return value
    .replace(/\([^)]*\)/g, ' ')
    .split(/\s*(?:,|\band\b|&)\s*/i)
    .map((n) => n.trim())
    .filter((n) => n.length > 1);
}

/** HOST: lines, in the review skill's form ("Full name, designation, company") or the older "Role · Name · confirmed". */
function fromHostLines(text: string): NotePerson[] | null {
  const lines = [...text.matchAll(/^\s*HOST\s*:\s*(.+)$/gim)].map((m) => m[1].trim());
  if (lines.length === 0) return null;
  const people: NotePerson[] = [];
  for (const line of lines) {
    if (/[·|]/.test(line)) {
      const [role = '', names = ''] = line.split(/\s*[·|]\s*/);
      if (PLACEHOLDER_NAME.test(names.trim())) people.push(makePerson('', role));
      else for (const n of splitNames(names)) people.push(makePerson(n, role));
      continue;
    }
    if (/^not confirmed/i.test(line)) {
      const first = line.match(/first name\s*["“']([A-Z][\w'’-]+)["”']/i)?.[1];
      const role = line.match(/\b(co-?founder|founder|owner|ceo|president)\b/i)?.[1];
      if (first || role) people.push(makePerson(first || '', role || ''));
      continue;
    }
    const parts = line.split(/\s*,\s*/);
    const title = parts.slice(1).find((p) => !CREDENTIAL.test(p.replace(/\./g, '')) && ROLE_WORD.test(p)) || '';
    people.push(makePerson(parts[0], title));
  }
  const out = dedupe(people.filter((p) => p.named || p.title));
  return out.length > 0 ? out : null;
}

// A named person written next to a founder / executive title anywhere in the note
const ROLE = '(?:[Cc]o-?[Ff]ounder|[Ff]ounder|[Oo]wner|CEO|[Pp]resident|[Mm]anaging [Dd]irector|CMO|COO|CTO)';
const NAME_WORD = "[A-Z][A-Za-z'’-]+";
const NAME = `(?:(?:Dr|Prof)\\.?\\s+)?${NAME_WORD}(?:\\s+${NAME_WORD}){1,3}`;
const NAME_THEN_ROLE = new RegExp(`(${NAME})((?:,\\s*[A-Z][A-Za-z.]{1,5})*),?\\s+(?:the\\s+|and\\s+)?(${ROLE})\\b`, 'g');
const norm = (v: string) => v.toLowerCase().replace(/[^a-z0-9]/g, '');

function fromBody(text: string, host: ChannelHost, companyName?: string | null): NotePerson[] | null {
  const people: NotePerson[] = [];
  for (const m of text.matchAll(NAME_THEN_ROLE)) {
    const name = m[1].trim();
    if (NOT_A_NAME.test(name) || /^(The|Our|His|Her|This|That|An?|Mail|Gap|Address)\b/.test(name)) continue;
    if (companyName && norm(name).includes(norm(companyName))) continue;
    people.push(makePerson(name, m[3]));
  }
  const found = dedupe(people);
  if (found.length > 0) return found;
  return host.title ? [makePerson('', host.title)] : null;
}

/** Everyone the notes name (or the role they mention when no name is given). Empty when the notes don't say. */
export function parsePeople(notes: string | null | undefined, companyName?: string | null): NotePerson[] {
  const text = String(notes || '');
  if (!text.trim()) return [];
  const direct = fromPeopleLines(text);
  if (direct) return direct;
  const hosts = fromHostLines(text);
  if (hosts) return hosts;
  const host = detectChannelHost(text, companyName);
  if (!host) return [];
  if (host.name) return dedupe(splitNames(host.name).map((n) => makePerson(n, host.title || '')));
  return fromBody(text, host, companyName) || [];
}

/** The Find email window's input for one person: name as first + surname, their title, confirmed. */
export function personAsHost(p: NotePerson): ChannelHost {
  const title = p.title || null;
  return {
    kind: /founder|owner/i.test(p.title) ? 'founder' : 'c_level',
    confidence: 'confirmed',
    name: `${p.first} ${p.last}`.trim() || null,
    title,
    evidence: null,
    searchTitles: title ? [title] : [],
  };
}

/** Lines that carry people details; the CRM shows them in People notes, not in Notes. */
const PEOPLE_LINE = /^\s*(?:PEOPLE(?: SOURCE)?|HOST(?: SOURCE)?|CHANNEL TYPE)\s*:/i;
const WEB_LINE = /^\s*(?:WEBSITE|LINKEDIN)\s*:/i;
const ABOUT_THE_PERSON = /\b(host|hosts|hosted|founder|co-?founder|ceo|owner|president|address)\b/i;

/**
 * The notes as the Notes column shows them: people lines removed, and any line that talks about a named
 * person as host or founder ("Dr. X … is the host", "Address Dr. X directly as the founder").
 * `forPreview` also drops the WEBSITE and LINKEDIN lines so the one-line preview shows real research.
 */
export function notesWithoutPeople(notes: string | null | undefined, people: NotePerson[], forPreview = false): string {
  const names = people.filter((p) => p.named).flatMap((p) => [p.name, p.last].filter((s) => s.length > 2));
  return String(notes || '')
    .split(/\r?\n/)
    .filter((line) => {
      if (PEOPLE_LINE.test(line)) return false;
      if (forPreview && WEB_LINE.test(line)) return false;
      return !(names.some((n) => line.includes(n)) && ABOUT_THE_PERSON.test(line));
    })
    .join('\n')
    .replace(/^\s*\n+/, '');
}

/** For the notes editor: the top people lines are set aside so they can't be edited away by accident. */
export function splitPeopleLines(notes: string | null | undefined): { visible: string; hidden: string } {
  const hidden: string[] = [];
  const visible: string[] = [];
  for (const line of String(notes || '').split(/\r?\n/)) (PEOPLE_LINE.test(line) ? hidden : visible).push(line);
  return { visible: visible.join('\n').replace(/^\s*\n+/, ''), hidden: hidden.join('\n') };
}

export function joinPeopleLines(hidden: string, visible: string): string {
  if (!hidden) return visible;
  return visible.trim() ? `${hidden}\n\n${visible}` : hidden;
}
