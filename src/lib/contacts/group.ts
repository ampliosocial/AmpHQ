import type { Guest } from '@/types/crm';
import { parsePeople, type NotePerson } from '@/lib/peopleNotes';
import { nameSig } from '@/lib/founders';

/** One person under a company in Contacts. */
export interface ContactPerson {
  key: string;
  /** main: the first Prime POC; backup: the other Prime POCs, in order; saved: found but not a Prime POC. */
  role: 'main' | 'backup' | 'saved';
  rank: number;
  name: string;
  title: string;
  email: string;
  status: 'verified' | 'risky' | 'not_checked';
  linkedin: string;
  /** The Prime POC as the notes name it (for Find emails); null for saved people. */
  poc: NotePerson | null;
  /** The person's own row in the set, when there is one (found by name or by Find people). */
  guestId?: string;
}

export interface ContactCompany {
  /** The company's own row. */
  guest: Guest;
  key: string;
  company: string;
  tier: string;
  format: string;
  people: ContactPerson[];
  /** People with an email found. */
  found: number;
}

const isPerson = (g: Guest) => {
  const n = (g.name || '').trim().toLowerCase();
  return Boolean(n && n !== (g.company || '').trim().toLowerCase());
};
const companyKey = (g: Guest) => (g.company || '').trim().toLowerCase() || `solo_${g.id}`;
const statusOf = (g: Guest): ContactPerson['status'] => {
  const s = String(g.raw_data?.['Email Status'] || '').toLowerCase();
  if (!g.email) return 'not_checked';
  if (s === 'risky') return 'risky';
  return 'verified';
};

/**
 * Companies with their people, as Feelz Bot's Contacts shows them: the Prime POCs from the notes first
 * (Main, then Backup 1, 2…), each with the email found for them, then anyone else found for the company.
 */
export function groupContacts(guests: Guest[]): ContactCompany[] {
  const peopleBy = new Map<string, Guest[]>();
  for (const g of guests) {
    if (!isPerson(g)) continue;
    const k = companyKey(g);
    if (!peopleBy.has(k)) peopleBy.set(k, []);
    peopleBy.get(k)!.push(g);
  }
  const out: ContactCompany[] = [];
  for (const c of guests) {
    if (isPerson(c)) continue;
    const key = companyKey(c);
    const found = peopleBy.get(key) || [];
    const used = new Set<string>();
    const pocs = parsePeople(c.notes, c.company).filter((p) => p.named);
    const people: ContactPerson[] = pocs.map((p, i) => {
      const hit = found.find((g) => !used.has(g.id) && nameSig(g.name) === nameSig(p.name));
      if (hit) used.add(hit.id);
      return {
        key: `${key}::${nameSig(p.name)}`,
        role: i === 0 ? 'main' : 'backup',
        rank: i,
        name: p.name,
        title: hit?.role || p.title,
        email: hit?.email || '',
        status: hit ? statusOf(hit) : 'not_checked',
        linkedin: hit?.linkedin || '',
        poc: p,
        guestId: hit?.id,
      };
    });
    for (const g of found) {
      if (used.has(g.id)) continue;
      people.push({ key: g.id, role: 'saved', rank: people.length, name: g.name, title: g.role || '', email: g.email || '', status: statusOf(g), linkedin: g.linkedin || '', poc: null, guestId: g.id });
    }
    out.push({
      guest: c,
      key,
      company: c.company || c.name,
      tier: String(c.raw_data?.Tier || ''),
      format: String(c.raw_data?.Format || ''),
      people,
      found: people.filter((p) => p.email).length,
    });
  }
  return out;
}

/** Contacts as rows for the Excel export: one row per person (a company with nobody gets one row). */
export function contactRows(companies: ContactCompany[]): (string | number)[][] {
  const rows: (string | number)[][] = [];
  for (const c of companies) {
    const base = [c.company, c.guest.website || '', c.guest.youtube || '', c.tier];
    if (!c.people.length) rows.push([...base, '', '', '', '', '', '']);
    for (const p of c.people) {
      const role = p.role === 'main' ? 'Main' : p.role === 'backup' ? `Backup ${p.rank}` : 'Saved';
      const status = p.status === 'verified' ? 'Verified' : p.status === 'risky' ? 'Risky' : 'Not checked';
      rows.push([...base, role, p.name, p.title, p.email, status, p.linkedin]);
    }
  }
  return rows;
}
export const CONTACT_HEADINGS = ['Company', 'Website', 'YouTube', 'Tier', 'Role', 'Person', 'Designation', 'Email', 'Status', 'LinkedIn'];
