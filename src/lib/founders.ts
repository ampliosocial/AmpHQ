import type { Guest } from '@/types/crm';
import { sanitizeNotesDisplay } from '@/lib/metadataSerializer';
import { parsePeople, type NotePerson } from '@/lib/peopleNotes';
import { companyDomain } from '@/lib/oppora/shared';

/**
 * The Prime POC column's people as a flat list, for ticking, bulk Find email and download.
 * One entry per person the notes name for each company in the current view (all pages).
 */
export interface FounderTarget {
  /** Stable id of this person in this company: "acme::kison|patel". */
  key: string;
  companyKey: string;
  /** The company's own row, which a found email is added under. */
  companyId: string;
  company: string;
  website: string;
  /** The website's domain for the email search; '' when the company has none. */
  domain: string;
  person: NotePerson;
  /** The person (or someone with the same first and last name) is already in the People tab. */
  added: boolean;
}

/** Same grouping key the company table uses. */
export const companyKeyOf = (g: Pick<Guest, 'company' | 'id'>): string =>
  g.company && g.company.trim() ? g.company.trim().toLowerCase() : `solo_${g.id}`;

/** "Dr. Gurpreet Singh Padda" and "Gurpreet Padda" give the same signature: first and last name only. */
export function nameSig(name: string | null | undefined): string {
  const tokens = String(name || '')
    .toLowerCase()
    .replace(/^(dr|mr|mrs|ms|prof)\.?\s+/, '')
    .replace(/[^\p{L}\p{N}'’\- ]+/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);
  if (tokens.length === 0) return '';
  return tokens.length === 1 ? tokens[0] : `${tokens[0]}|${tokens[tokens.length - 1]}`;
}

export const founderKey = (companyKey: string, person: NotePerson, index = 0): string =>
  person.named ? `${companyKey}::${nameSig(person.name)}` : `${companyKey}::~${index}`;

/** A person who can be searched: has a name and isn't in the People tab yet. */
export const isSearchable = (t: FounderTarget): boolean => t.person.named && !t.added;

/** Titles worth passing to the search; generic ones ("Host", "Executive") are left blank. */
const CLEAN_TITLE = /^(co-?founder|founder|owner|ceo|president|managing director|cmo|coo|cto|cro|cfo|chief .+ officer)$/i;
/**
 * The designation saved with a person found by Find emails: the title the notes give, without a trailing
 * "(…)" aside. Oppora's email search returns only the email, so the designation comes from here.
 */
export const designationOf = (title: string): string => title.replace(/\s*\([^)]*\)?\s*$/, '').replace(/\s+/g, ' ').trim().slice(0, 140);

export const searchTitle =(title: string): string => {
  const t = title.replace(/\s*\(.*\)\s*/, '').trim();
  return CLEAN_TITLE.test(t) ? t : '';
};

const isPocRecord = (g: Guest): boolean => {
  const name = (g.name || '').trim().toLowerCase();
  const company = (g.company || '').trim().toLowerCase();
  return Boolean(name && company && name !== company);
};

/**
 * `companyLeads`: one row per company in the view (every page). `pool`: all rows of the view, so the
 * people already added to each company can be found. Notes and website are read the way the table reads them.
 */
export function buildFounderTargets(companyLeads: Guest[], pool: Guest[]): FounderTarget[] {
  const pocsByCompany = new Map<string, Guest[]>();
  for (const g of pool) {
    if (!isPocRecord(g)) continue;
    const key = companyKeyOf(g);
    const list = pocsByCompany.get(key);
    if (list) list.push(g);
    else pocsByCompany.set(key, [g]);
  }

  const out: FounderTarget[] = [];
  for (const lead of companyLeads) {
    const companyKey = companyKeyOf(lead);
    const pocs = pocsByCompany.get(companyKey) || [];
    const notes = sanitizeNotesDisplay(lead.notes || pocs.find((p) => p.notes)?.notes || '');
    const company = lead.company?.trim() || '';
    const people = parsePeople(notes, company);
    if (people.length === 0) continue;

    const website = lead.website || pocs.find((p) => p.website)?.website || lead.raw_data?.company_website || '';
    const domain = companyDomain(website) || '';
    const added = new Set(pocs.map((p) => nameSig(p.name)).filter(Boolean));

    people.forEach((person, i) => {
      out.push({
        key: founderKey(companyKey, person, i),
        companyKey,
        companyId: lead.id,
        company,
        website,
        domain,
        person,
        added: person.named && added.has(nameSig(person.name)),
      });
    });
  }
  return out;
}

const csvCell = (v: string) => (/[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

/** Company, Person, Designation, Website and whether the person is already in the People tab. */
export function foundersToCsv(targets: FounderTarget[]): string {
  const rows = [['Company', 'Person', 'Designation', 'Website', 'In People tab']];
  for (const t of targets) {
    rows.push([t.company, t.person.named ? t.person.name : '', t.person.title, t.website, t.added ? 'Yes' : 'No']);
  }
  return rows.map((r) => r.map(csvCell).join(',')).join('\r\n');
}
