/**
 * Find People from Contacts: the Prime POC's email by name first, then other decision makers from Oppora,
 * at most `max` people per company in all. Pure helpers, shared by the modal and the server.
 */
import { nameSig } from '@/lib/founders';
import { companyDomain } from '@/lib/oppora/shared';
import { DEPARTMENTS, type PeopleFilter } from '@/lib/oppora/people';

/** People per company in Contacts: the Prime POC and three others. */
export const CONTACT_MAX_PER_COMPANY = 4;

/** Decision makers: founders, owners, C-level (CEO, CMO…), presidents, VPs, directors (MDs, marketing heads). */
export const CONTACT_PEOPLE_FILTER: PeopleFilter = {
  managementLevels: ['C-Level', 'Owner / Partner', 'Vice President', 'Director'],
  departments: [...DEPARTMENTS],
  titles: [],
  experience: '',
  leadLimit: CONTACT_MAX_PER_COMPANY - 1,
};

/** What a company already has: how many people, and their name signatures. */
export interface CompanyPeople {
  count: number;
  names: Set<string>;
}

export function companyPeople(people: { name?: string | null }[]): CompanyPeople {
  return { count: people.length, names: new Set(people.map((p) => nameSig(p.name)).filter(Boolean)) };
}

/** Free places at a company under the cap. */
export const slotsLeft = (have: number, max: number) => Math.max(0, max - have);

/**
 * The most a Contacts run can cost, before anything is spent. Prime POC emails cost 1 each, only when found.
 * Oppora costs 1 per person and 1 per email, up to `leadLimit` each, at companies with a website, a free place
 * after their Prime POCs, and (unless findAgain) not searched before.
 */
export function estimateContactRun(
  companies: { website: string | null | undefined; searched: boolean; people: number; pocsToFind: number }[],
  opts: { leadLimit: number; max: number; primeFirst: boolean; findAgain: boolean }
) {
  let pocs = 0;
  let toSearch = 0;
  let full = 0;
  let noWebsite = 0;
  let alreadySearched = 0;
  for (const c of companies) {
    const site = Boolean(companyDomain(c.website));
    const pocsHere = opts.primeFirst && site ? Math.min(c.pocsToFind, slotsLeft(c.people, opts.max)) : 0;
    pocs += pocsHere;
    if (!site) {
      noWebsite++;
      continue;
    }
    // A POC that might be found still leaves room in the bound; only companies already full are left out.
    if (slotsLeft(c.people, opts.max) === 0) {
      full++;
      continue;
    }
    if (c.searched) alreadySearched++;
    if (!c.searched || opts.findAgain) toSearch++;
  }
  const people = toSearch * opts.leadLimit;
  return { pocs, toSearch, full, noWebsite, alreadySearched, maxPeopleCredits: people, maxEmailCredits: people, total: pocs + people * 2 };
}

/**
 * Which people Oppora found are worth an email lookup: not someone the company already has (same name),
 * and no more than the company's free places. Saves paying for emails that would be thrown away.
 */
export function leadsWorthEmailing<L extends { companyId: string; name: string }>(leads: L[], have: Map<string, CompanyPeople>, max: number): L[] {
  const taken = new Map<string, { count: number; names: Set<string> }>();
  const out: L[] = [];
  for (const l of leads) {
    const h = have.get(l.companyId) || { count: 0, names: new Set<string>() };
    const t = taken.get(l.companyId) || { count: h.count, names: new Set(h.names) };
    taken.set(l.companyId, t);
    const sig = nameSig(l.name);
    if (sig && t.names.has(sig)) continue;
    if (t.count >= max) continue;
    t.count++;
    if (sig) t.names.add(sig);
    out.push(l);
  }
  return out;
}

/** At save time: new people to add for a company, never past the cap and never a name it already has. */
export function capNewPeople<L extends { name: string }>(candidates: L[], have: CompanyPeople, max: number): L[] {
  const names = new Set(have.names);
  let count = have.count;
  const out: L[] = [];
  for (const l of candidates) {
    if (count >= max) break;
    const sig = nameSig(l.name);
    if (sig && names.has(sig)) continue;
    if (sig) names.add(sig);
    count++;
    out.push(l);
  }
  return out;
}
