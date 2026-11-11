import { companyDomain } from './shared';

/** Oppora's management levels, exactly as its Find People filter lists them. */
export const MANAGEMENT_LEVELS = [
  'C-Level',
  'Owner / Partner',
  'Vice President',
  'Director',
  'Senior',
  'Experienced Manager',
  'Entry Level Manager',
  'Strategic',
  'Entry',
  'In Training',
] as const;

/** Oppora's departments. Find People needs at least one, so all are on by default. */
export const DEPARTMENTS = [
  'Arts and Design',
  'Consulting',
  'Customer Success and Support',
  'Engineering',
  'Finance',
  'Human Resources',
  'Legal',
  'Marketing',
  'Operations',
  'Product Management',
  'Research',
  'Sales',
] as const;

/** Oppora's years-of-experience buckets. */
export const EXPERIENCE_OPTIONS = [
  'Less than 1 year',
  '1 to 2 years',
  '3 to 5 years',
  '6 to 10 years',
  'More than 10 years',
] as const;

export const MAX_LEAD_LIMIT = 10;

export interface PeopleFilter {
  managementLevels: string[];
  departments: string[];
  /** Optional job titles; leaving them out lets any title at those levels through. */
  titles: string[];
  /** One experience bucket, or '' for any. */
  experience: string;
  /** People to find per company. */
  leadLimit: number;
}

export const DEFAULT_PEOPLE_FILTER: PeopleFilter = {
  managementLevels: ['C-Level', 'Owner / Partner', 'Vice President'],
  departments: [...DEPARTMENTS],
  titles: [],
  experience: '',
  leadLimit: 2,
};

/** Oppora `find_leads_for_companies` arguments. Always Standard search (1 credit per person). */
export function toFindLeadsArgs(filter: PeopleFilter, target: { listId: number; companyIds: number[] }): Record<string, unknown> {
  const args: Record<string, unknown> = {
    list_id: target.listId,
    company_ids: target.companyIds,
    management_level: filter.managementLevels,
    departments: filter.departments.length > 0 ? filter.departments : [...DEPARTMENTS],
    lead_limit: filter.leadLimit,
    source_tiers: ['standard'],
  };
  if (filter.titles.length > 0) args.title = filter.titles;
  if (filter.experience) args.experience = [filter.experience];
  return args;
}

/**
 * What a Find People run will do, shown before anything is spent.
 * Each person found costs 1 credit and each email found costs 1, so a company costs at most 2 x leadLimit.
 * Companies searched before are only counted when `findAgain` is on; companies without a website never are.
 */
export function estimatePeopleRun(
  companies: { website: string | null | undefined; searched: boolean }[],
  leadLimit: number,
  options: { findAgain?: boolean } = {}
) {
  let toSearch = 0;
  let alreadySearched = 0;
  let noWebsite = 0;
  for (const c of companies) {
    if (!companyDomain(c.website)) noWebsite++;
    else {
      if (c.searched) alreadySearched++;
      if (!c.searched || options.findAgain) toSearch++;
    }
  }
  return { toSearch, alreadySearched, noWebsite, maxPeopleCredits: toSearch * leadLimit, maxEmailCredits: toSearch * leadLimit };
}

const normName = (s: string | null | undefined) =>
  String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9&]+/g, ' ')
    .trim();

/** Which AmpHQ company a person in the Oppora list belongs to: by website domain, then by name. */
export function companyForLead<C extends { id: string; company: string; website: string }>(
  lead: { company_domain?: string | null; company_name?: string | null },
  companies: C[]
): C | null {
  const domain = companyDomain(lead.company_domain);
  if (domain) {
    const byDomain = companies.find((c) => companyDomain(c.website) === domain);
    if (byDomain) return byDomain;
  }
  const name = normName(lead.company_name);
  return (name && companies.find((c) => normName(c.company) === name)) || null;
}

/**
 * The background task an Oppora list tool started. Oppora puts it at the top level for some tools
 * (find_emails_for_leads) and under `result` for others (find_leads_for_companies).
 */
export function readTaskReply(reply: unknown): { taskId: number | null; done: boolean } {
  const top = (reply && typeof reply === 'object' ? reply : {}) as Record<string, unknown>;
  const inner = (top.result && typeof top.result === 'object' ? top.result : {}) as Record<string, unknown>;
  const pick = (key: string) => (inner[key] !== undefined ? inner[key] : top[key]);
  const rawId = Number(pick('task_id'));
  const status = String(pick('status') ?? '').toLowerCase();
  return {
    taskId: Number.isFinite(rawId) && rawId > 0 ? rawId : null,
    done: pick('search_complete') === true || status === 'completed' || status === 'success',
  };
}
