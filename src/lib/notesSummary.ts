/**
 * A two-line summary of a company's notes for the Lead Pipeline table:
 * the channel type ("Founder-led") and the most useful line to scan
 * (the gap the review found, else the first real line of the notes).
 */
export interface NotesSummary {
  /** "Founder-led", "Organization-led"… from "CHANNEL TYPE: …"; null when the notes don't say. */
  type: string | null;
  /** The words in brackets after the channel type, e.g. "physician-founder, single on-camera host". */
  detail: string | null;
  /** The line worth reading at a glance; null when the notes are empty. */
  line: string | null;
}

const CHANNEL_TYPE = /^channel\s*type\s*:\s*(.+)$/i;
/** Section headings such as "WHAT'S GOOD" or "MAIL ANGLE:" (no lowercase letters). */
const isHeading = (s: string) => /^[^a-z]*$/.test(s) && /[A-Z]/.test(s) && s.length <= 40;
const stripBullet = (s: string) => s.replace(/^[\s•\-*–·]+/, '').trim();

export function summarizeNotes(notes: string | null | undefined): NotesSummary {
  const lines = String(notes || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return { type: null, detail: null, line: null };

  let type: string | null = null;
  let detail: string | null = null;
  const content: string[] = [];
  for (const raw of lines) {
    const m = raw.match(CHANNEL_TYPE);
    if (m && type === null) {
      const value = m[1].trim();
      const open = value.indexOf('(');
      type = (open > 0 ? value.slice(0, open) : value).trim().replace(/[.,;:]$/, '') || null;
      const inner = open > 0 ? value.slice(open + 1).replace(/\)\s*$/, '').trim() : '';
      detail = inner || null;
      continue;
    }
    if (isHeading(raw)) continue;
    const text = stripBullet(raw);
    if (text) content.push(text);
  }

  const gap = content.find((l) => /^gap\b/i.test(l) || /\bgap\s*:/i.test(l));
  const line = gap ? gap.replace(/^gap\s*[:\-–]\s*/i, '') : content[0] || null;
  return { type, detail, line };
}
