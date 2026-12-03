/** Outbox: people from Contacts with an email, and the 5-email sequence written for each. Shared by server and UI. */
import { readDelimited } from '@/lib/warm/shared';

export const STEPS = [1, 2, 3, 4, 5] as const;
/** Suggested send day and purpose of each email (Oppora sets the real schedule). */
export const STEP_INFO = [
  { day: 0, label: 'Opener' },
  { day: 3, label: 'Follow-up' },
  { day: 7, label: 'Follow-up' },
  { day: 12, label: 'Follow-up' },
  { day: 18, label: 'Breakup' },
] as const;

export type OutboxStatus = 'new' | 'written' | 'approved';

export interface OutboxSet {
  id: string;
  name: string;
  created_at: string;
  created_by: string | null;
  created_by_name: string;
  people: number;
  written: number;
  approved: number;
  can_manage: boolean;
}

/** A person as the list shows them (no email bodies, to keep the page light). */
export interface OutboxPerson {
  id: string;
  set_id: string;
  guest_id: string | null;
  position: number;
  company: string;
  website: string;
  youtube: string;
  company_linkedin: string;
  person: string;
  first_name: string;
  last_name: string;
  designation: string;
  email: string;
  email_status: string;
  linkedin: string;
  is_prime_poc: boolean;
  status: OutboxStatus;
}

/** A person with the notes and the 5 emails (when opened, and for export). */
export interface OutboxPersonFull extends OutboxPerson {
  notes: string;
  subjects: string[];
  bodies: string[];
}

export const OUTBOX_LIST_COLUMNS =
  'id, set_id, guest_id, position, company, website, youtube, company_linkedin, person, first_name, last_name, designation, email, email_status, linkedin, is_prime_poc, status';
export const OUTBOX_FULL_COLUMNS = `${OUTBOX_LIST_COLUMNS}, notes, subject_1, subject_2, subject_3, subject_4, subject_5, body_1, body_2, body_3, body_4, body_5`;

/** Database row -> person with subjects[] and bodies[]. */
export function toFull(r: Record<string, unknown>): OutboxPersonFull {
  const s = (k: string) => String(r[k] ?? '');
  return {
    ...(r as unknown as OutboxPerson),
    status: (['new', 'written', 'approved'].includes(s('status')) ? s('status') : 'new') as OutboxStatus,
    notes: s('notes'),
    subjects: STEPS.map((n) => s(`subject_${n}`)),
    bodies: STEPS.map((n) => s(`body_${n}`)),
  };
}

/** subjects[] and bodies[] -> database columns (missing ones untouched). */
export function emailColumns(subjects?: string[], bodies?: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  STEPS.forEach((n, i) => {
    if (subjects && typeof subjects[i] === 'string') out[`subject_${n}`] = subjects[i].trim().slice(0, 300);
    if (bodies && typeof bodies[i] === 'string') out[`body_${n}`] = bodies[i].replace(/\r\n/g, '\n').trim().slice(0, 8000);
  });
  return out;
}

/** Written when all 5 subjects and 5 bodies are filled; approval is kept only while that stays true. */
export function statusFor(subjects: string[], bodies: string[], current: OutboxStatus): OutboxStatus {
  const complete = STEPS.every((_, i) => (subjects[i] || '').trim() && (bodies[i] || '').trim());
  if (!complete) return 'new';
  return current === 'approved' ? 'approved' : 'written';
}

/** Which of the 5 subjects and bodies are still empty, e.g. ["Subject 3", "Email 5"]. */
export function missingParts(subjects: string[], bodies: string[]): string[] {
  const out: string[] = [];
  STEPS.forEach((n, i) => {
    if (!(subjects[i] || '').trim()) out.push(`Subject ${n}`);
    if (!(bodies[i] || '').trim()) out.push(`Email ${n}`);
  });
  return out;
}

/** "Dr. Daniel J. Reyes" -> Daniel, Reyes. */
export function splitName(name: string): { first: string; last: string } {
  const t = String(name || '')
    .replace(/^(dr|mr|mrs|ms|prof)\.?\s+/i, '')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
  if (!t.length) return { first: '', last: '' };
  return { first: t[0], last: t.length > 1 ? t[t.length - 1] : '' };
}

/** Column headings of the Oppora export. Rename here if Oppora's import wants other names. */
export const OUTBOX_EXPORT_HEADINGS = [
  'Company', 'First Name', 'Last Name', 'Person', 'Designation', 'Email', 'Email Status', 'Website', 'YouTube', 'LinkedIn', 'Company LinkedIn',
  'Subject 1', 'Email 1', 'Subject 2', 'Email 2', 'Subject 3', 'Email 3', 'Subject 4', 'Email 4', 'Subject 5', 'Email 5', 'Status', 'Notes',
];
export const OUTBOX_EXPORT_WIDTHS = [26, 14, 14, 22, 26, 30, 10, 28, 34, 34, 34, 30, 60, 30, 60, 30, 60, 30, 60, 30, 60, 10, 80];
const STATUS_LABEL: Record<OutboxStatus, string> = { new: 'Not written', written: 'Written', approved: 'Approved' };
export const statusLabel = (s: OutboxStatus) => STATUS_LABEL[s] || 'Not written';

export function outboxExportRows(people: OutboxPersonFull[]): string[][] {
  return people.map((p) => [
    p.company, p.first_name, p.last_name, p.person, p.designation, p.email, p.email_status, p.website, p.youtube, p.linkedin, p.company_linkedin,
    ...STEPS.flatMap((_, i) => [p.subjects[i] || '', p.bodies[i] || '']),
    statusLabel(p.status),
    // The review notes (mail angle, post-production gaps), to refer to; Excel holds up to 32,767 characters a cell
    (p.notes || '').slice(0, 32000),
  ]);
}

/** One pasted row: whose emails (by address), and the subjects and bodies given. */
export interface OutboxPasteRow {
  email: string;
  subjects: string[];
  bodies: string[];
}

const norm = (h: string) => (h || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

/**
 * Paste emails from a sheet: the export's own columns (Email, Subject 1, Email 1 … Subject 5, Email 5).
 * "Body 1" also works for the email text. Tabs or commas. The header row is required.
 */
export function parseOutboxPaste(text: string): OutboxPasteRow[] {
  const t = (text || '').replace(/^\uFEFF/, '').trim();
  if (!t) return [];
  const delim = t.split(/\r?\n/)[0].includes('\t') ? '\t' : ',';
  const rows = readDelimited(t, delim).filter((r) => r.some((c) => c.trim()));
  if (rows.length < 2) return [];
  const head = rows[0].map(norm);
  let addr = -1;
  const subj: number[] = [-1, -1, -1, -1, -1];
  const body: number[] = [-1, -1, -1, -1, -1];
  head.forEach((h, i) => {
    let m = h.match(/^(?:subject|subject line)\s*([1-5])$/);
    if (m) return void (subj[Number(m[1]) - 1] = i);
    m = h.match(/^(?:email|body|mail|email body)\s*([1-5])$/);
    if (m) return void (body[Number(m[1]) - 1] = i);
    if (addr < 0 && /^(email|email address|work email|e mail)$/.test(h)) addr = i;
  });
  if (addr < 0) return [];
  const out: OutboxPasteRow[] = [];
  for (const r of rows.slice(1, 2001)) {
    const email = (r[addr] || '').trim().toLowerCase();
    if (!email.includes('@')) continue;
    out.push({ email, subjects: subj.map((i) => (i >= 0 ? (r[i] || '').trim() : '')), bodies: body.map((i) => (i >= 0 ? (r[i] || '').trim() : '')) });
  }
  return out;
}
