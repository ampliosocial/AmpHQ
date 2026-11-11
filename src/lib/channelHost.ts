/**
 * Who hosts a YouTube channel, read from the notes the YT sorting review writes.
 * Founder-led or C-level-led channels get a green marker in the Lead Pipeline, so the right title can be
 * searched in Find People.
 *
 * Reads the structured line first:   HOST: Founder · Kison Patel · Likely (channel banner)
 * and falls back to the older wording: CHANNEL TYPE: Founder-led (...) / Executive-led (...)
 */

export interface ChannelHost {
  kind: 'founder' | 'c_level';
  /** "likely" when the notes say the host or title still has to be confirmed. */
  confidence: 'confirmed' | 'likely';
  name: string | null;
  title: string | null;
  evidence: string | null;
  /** Titles to search for in Find People. */
  searchTitles: string[];
}

const FOUNDER_ROLE = /\b(co-?founder|cofounder|founder|owner)\b/i;
const C_LEVEL_ROLE = /\b(ceo|president|cmo|coo|cto|cro|cfo|c-level|chief\s+\w+\s+officer|managing director|executive)\b/i;
const SPECIFIC_C_TITLE = /\b(CEO|President|CMO|COO|CTO|CRO|CFO|Managing Director|Chief [A-Z]\w+ Officer)\b/;
const UNSURE = /\b(believed|likely|not confirmed|unconfirmed|to be confirmed|confirm (?:his|her|their|the)?\s*(?:title|role)|confirm before|check (?:linkedin|their site|the site))\b/i;
const NAME = "([A-Z][a-z]+(?: [A-Z][a-z'-]+){1,2})";

function searchTitlesFor(kind: ChannelHost['kind'], title: string | null): string[] {
  if (kind === 'founder') return ['Founder', 'Co-Founder', 'CEO'];
  const specific = title?.match(SPECIFIC_C_TITLE)?.[0];
  return specific ? [specific] : ['CEO', 'President'];
}

/** The structured HOST line written by the updated YT sorting review skill. */
function fromHostLine(text: string): ChannelHost | null | undefined {
  const line = text.match(/^\s*HOST:\s*(.+)$/im)?.[1];
  if (!line) return undefined;
  const [role = '', rawName = '', rawConfidence = ''] = line.split(/\s*[·|]\s*/);
  const kind: ChannelHost['kind'] | null = FOUNDER_ROLE.test(role) ? 'founder' : C_LEVEL_ROLE.test(role) ? 'c_level' : null;
  if (!kind) return null;
  // Only a field that is entirely a placeholder means "no name"; "Ryan (surname not confirmed)" keeps "Ryan (…)".
  const name = /^(name not (shown|confirmed)|not shown|unknown|n\/a|-?)$/i.test(rawName.trim()) ? null : rawName.trim();
  const title = role.trim() || null;
  return {
    kind,
    confidence: /^\s*confirmed\b/i.test(rawConfidence) ? 'confirmed' : 'likely',
    name,
    title,
    evidence: rawConfidence.match(/\(([^)]+)\)/)?.[1]?.trim() || null,
    searchTitles: searchTitlesFor(kind, title),
  };
}

/** Older notes: the CHANNEL TYPE line only. */
function fromChannelType(text: string, companyName?: string | null): ChannelHost | null {
  const line = text.match(/CHANNEL TYPE:\s*([^\n]+)/i)?.[1]?.trim();
  if (!line) return null;
  const kind: ChannelHost['kind'] | null =
    /^founder-led\b/i.test(line) || /\blikely founder-led\b/i.test(line)
      ? 'founder'
      : /^(executive|ceo|c-level)-led\b/i.test(line)
        ? 'c_level'
        : null;
  if (!kind) return null;

  let name =
    line.match(new RegExp(`\\bhost(?:ed by)?\\s+${NAME}`))?.[1] ||
    line.match(new RegExp(`\\b(?:CEO|Founder|Co-Founder|President|Managing Director)\\s+${NAME}`))?.[1] ||
    null;
  if (!name) {
    // "Founder-led (Nick Koumalatsos, ex-Marine ...)" names the person first; "(Acme Inc, a ...)" names a company.
    const first = line.match(new RegExp(`\\((?:Dr\\.?\\s+)?${NAME},\\s*(.{0,12})`));
    if (first && !/^(inc|llc|ltd|an?\s)/i.test(first[2])) name = first[1];
  }
  // The company's own name is never the host's name.
  const norm = (v: string) => v.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (name && companyName && norm(name) === norm(companyName)) name = null;
  const title = kind === 'c_level' ? line.match(SPECIFIC_C_TITLE)?.[0] || 'Executive' : 'Founder';
  return {
    kind,
    confidence: UNSURE.test(line) ? 'likely' : 'confirmed',
    name,
    title,
    evidence: line.length > 180 ? `${line.slice(0, 177)}…` : line,
    searchTitles: searchTitlesFor(kind, title),
  };
}

export function detectChannelHost(notes: string | null | undefined, companyName?: string | null): ChannelHost | null {
  const text = String(notes || '');
  if (!text.trim()) return null;
  const structured = fromHostLine(text);
  if (structured !== undefined) return structured;
  return fromChannelType(text, companyName);
}

export interface HostPerson {
  full: string;
  first: string;
  last: string;
}

/**
 * The people named in a HOST name field, split for an email search:
 * "Mike Canet, Ryan Herbert" -> two people; "Ryan (surname not confirmed)" -> Ryan, no surname; "Dr." dropped.
 */
export function hostPeople(names: string | null | undefined): HostPerson[] {
  return String(names || '')
    .replace(/\([^)]*\)/g, ' ')
    .split(/\s*(?:,|\band\b|&)\s*/i)
    .map((n) => n.replace(/^(dr|mr|mrs|ms|prof)\.?\s+/i, '').replace(/\s+/g, ' ').trim())
    .filter((n) => n.length > 1)
    .map((full) => {
      const [first, ...rest] = full.split(' ');
      return { full, first, last: rest.join(' ') };
    });
}
