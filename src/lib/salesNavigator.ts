/**
 * Sales Navigator search links for a company: no scraping, just a link that
 * opens Sales Navigator (in your own LinkedIn login) already filtered to the
 * people who buy video and content services at a company of that size.
 * Needs a Sales Navigator seat on that LinkedIn account.
 */

// Sales Navigator's seniority filter ids
const OWNER = { id: 320, text: 'Owner / Partner' };
const CXO = { id: 310, text: 'CXO' };
const VP = { id: 300, text: 'Vice President' };
const DIRECTOR = { id: 220, text: 'Director' };

export type SalesNavTier = 'small' | 'mid' | 'large';

interface Target {
  seniority: { id: number; text: string }[];
  /** Title words; a person matches when their current title contains any of them. Empty: any title. */
  titles: string[];
  /** Who it finds, for the button's tooltip. */
  who: string;
}

const TARGETS: Record<SalesNavTier, Target> = {
  // Founders and the C-suite sign off on video and content themselves.
  small: { seniority: [OWNER, CXO], titles: [], who: 'founders, owners, partners and C-level' },
  // Still founder-led, but marketing leaders often own content.
  mid: {
    seniority: [OWNER, CXO, VP, DIRECTOR],
    titles: ['CEO', 'Founder', 'Marketing', 'Brand', 'Content', 'Growth', 'Communications'],
    who: 'the CEO, founders and marketing, brand, content and growth leaders',
  },
  // The CEO rarely buys this; marketing and content leaders do.
  large: {
    seniority: [CXO, VP, DIRECTOR],
    titles: ['Marketing', 'Brand', 'Content', 'Social Media', 'Video', 'Communications'],
    who: 'marketing, brand, content, social, video and communications leaders',
  },
};

/**
 * Company size tier from the Employees value ("11–50", "201-500", "1,001–5,000", "10001+", "35").
 * Uses the lower end of a band. Unknown sizes count as small, the Ideal Customer for most sets.
 */
export function salesNavTier(employees: string | null | undefined): SalesNavTier {
  const first = String(employees || '').match(/\d[\d,]*/);
  if (!first) return 'small';
  const n = Number(first[0].replace(/,/g, ''));
  if (!Number.isFinite(n) || n <= 50) return 'small';
  if (n <= 200) return 'mid';
  return 'large';
}

/** Sales Navigator escapes these inside its query values. */
function svalue(text: string): string {
  return encodeURIComponent(text.trim()).replace(/[(),:]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
}

const included = (text: string) => `(text:${svalue(text)},selectionType:INCLUDED)`;

/** What the notes say about who hosts the channel (see lib/channelHost). */
export interface NotesHost {
  name: string | null;
  title: string | null;
  searchTitles: string[];
}

const url = (query: string) => `https://www.linkedin.com/sales/search/people?query=${encodeURIComponent(query)}`;

/**
 * People search at this company. The notes come first: the host they name, or
 * else the host's role; otherwise the likely buyers for the company's size.
 * `url` is '' when there is no company name. `source` says which was used.
 */
export function salesNavigatorLink(
  companyName: string | null | undefined,
  employees?: string | null,
  host?: NotesHost | null
): { url: string; tier: SalesNavTier; who: string; source: 'notes_name' | 'notes_role' | 'size' } {
  const tier = salesNavTier(employees);
  const target = TARGETS[tier];
  const name = String(companyName || '').replace(/\s+/g, ' ').trim();
  if (!name) return { url: '', tier, who: target.who, source: 'size' };
  const company = `(type:CURRENT_COMPANY,values:List(${included(name)}))`;

  const person = host?.name?.replace(/\s+/g, ' ').trim();
  if (person) {
    return {
      url: url(`(keywords:${svalue(person)},filters:List(${company}))`),
      tier,
      who: `${person}${host?.title ? ` (${host.title})` : ''}, the host named in the notes`,
      source: 'notes_name',
    };
  }
  const roles = (host?.searchTitles || []).map((t) => t.trim()).filter(Boolean);
  if (roles.length > 0) {
    return {
      url: url(`(filters:List(${company},(type:CURRENT_TITLE,values:List(${roles.map(included).join(',')}))))`),
      tier,
      who: `the ${roles.join(' / ')} (the notes say they host the channel)`,
      source: 'notes_role',
    };
  }

  const filters = [
    company,
    `(type:SENIORITY_LEVEL,values:List(${target.seniority
      .map((s) => `(id:${s.id},text:${svalue(s.text)},selectionType:INCLUDED)`)
      .join(',')}))`,
  ];
  if (target.titles.length > 0) {
    filters.push(`(type:CURRENT_TITLE,values:List(${target.titles.map(included).join(',')}))`);
  }
  return { url: url(`(filters:List(${filters.join(',')}))`), tier, who: target.who, source: 'size' };
}

/** The small-company search (founders and C-level), kept for callers without a size. */
export function salesNavigatorPeopleUrl(companyName: string | null | undefined): string {
  return salesNavigatorLink(companyName).url;
}
