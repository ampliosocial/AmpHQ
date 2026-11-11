import { isUnavailableText } from '@/lib/constants';

/** Hosts that are never a company's own website, so they can't identify it in Oppora. */
const NON_COMPANY_HOSTS = [
  'youtube.com',
  'youtu.be',
  'linkedin.com',
  'facebook.com',
  'instagram.com',
  'twitter.com',
  'x.com',
  'tiktok.com',
  'linktr.ee',
  'google.com',
];

/**
 * The bare domain Oppora should search, e.g. "https://www.Acme.com/about" -> "acme.com".
 * Returns null when the website is missing or is a social / video profile.
 */
export function companyDomain(website: string | null | undefined): string | null {
  if (isUnavailableText(website)) return null;
  const raw = String(website).trim();
  let host: string;
  try {
    host = new URL(/^[a-z]+:\/\//i.test(raw) ? raw : `https://${raw}`).hostname;
  } catch {
    return null;
  }
  host = host.toLowerCase().replace(/^www\./, '');
  if (!host.includes('.')) return null;
  if (NON_COMPANY_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))) return null;
  return host;
}

/** "https://www.linkedin.com/company/acme/" -> "acme", so differently written URLs compare equal. */
export function linkedinCompanySlug(url: string | null | undefined): string | null {
  const m = String(url || '').toLowerCase().match(/linkedin\.com\/company\/([^/?#]+)/);
  return m ? decodeURIComponent(m[1]) : null;
}

/** raw_data keys on a company row that record its last Find People result. */
export const OPPORA_STATUS_KEY = 'Oppora Status';
export const OPPORA_SEARCHED_KEY = 'Oppora Searched';

/** Result labels shown on the company row. A failed or unfinished search can be retried, so it doesn't count as searched. */
export const OPPORA_STATUS = {
  noWebsite: 'No website',
  nobodyFound: 'Nobody found',
  noVerifiedContact: 'No verified contact',
  failed: 'Search failed',
  searching: 'Searching',
  found: (n: number) => `${n} found`,
} as const;

export function isCompanySearched(rawData: Record<string, string> | null | undefined): boolean {
  const status = rawData?.[OPPORA_STATUS_KEY];
  return Boolean(status) && status !== OPPORA_STATUS.failed && status !== OPPORA_STATUS.searching;
}
