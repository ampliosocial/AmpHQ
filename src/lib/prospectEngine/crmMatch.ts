import { companyDomain } from '@/lib/oppora/shared';

/** A CRM record (lead, person, client or YT Sorting entry) reduced to what's needed for matching. */
export interface CrmRecord {
  id: string;
  company: string;
  website: string;
  youtube: string;
  /** Channel id saved by the YT Sorting classifier, when known. */
  channelId: string | null;
  /** Where it lives, e.g. "Lead Pipeline", "Client", "YT Sorting". */
  where: string;
}

export interface CrmIndex {
  byChannelId: Map<string, CrmRecord>;
  byHandle: Map<string, CrmRecord>;
  byDomain: Map<string, CrmRecord>;
  byName: Map<string, CrmRecord>;
}

export interface CrmMatch {
  guestId: string;
  company: string;
  matchedBy: 'YouTube channel' | 'YouTube handle' | 'Website domain' | 'Company name';
  where: string;
}

/** "The ACME Company LLC" -> "acme": lower case, no punctuation, no "the" or legal suffixes. */
export function normaliseCompanyName(name: string | null | undefined): string {
  return String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9&\s]/g, ' ')
    .replace(/\b(the|inc|incorporated|llc|ltd|limited|co|corp|corporation|company|gmbh|plc)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const channelIdOf = (url: string) => url.match(/youtube\.com\/channel\/(UC[\w-]{20,})/i)?.[1] || null;
const handleOf = (url: string) => url.match(/youtube\.com\/@([\w.-]+)/i)?.[1]?.toLowerCase() || null;

export function buildCrmIndex(records: CrmRecord[]): CrmIndex {
  const index: CrmIndex = { byChannelId: new Map(), byHandle: new Map(), byDomain: new Map(), byName: new Map() };
  for (const r of records) {
    const ids = [r.channelId, channelIdOf(r.youtube || '')].filter((x): x is string => Boolean(x));
    for (const id of ids) if (!index.byChannelId.has(id)) index.byChannelId.set(id, r);
    const handle = handleOf(r.youtube || '');
    if (handle && !index.byHandle.has(handle)) index.byHandle.set(handle, r);
    const domain = companyDomain(r.website);
    if (domain && !index.byDomain.has(domain)) index.byDomain.set(domain, r);
    const name = normaliseCompanyName(r.company);
    if (name.length >= 3 && !index.byName.has(name)) index.byName.set(name, r);
  }
  return index;
}

/** Is this channel already in the CRM? Checked by channel id, handle, website domain, then company name. */
export function matchChannelToCrm(
  channel: { channelId: string; customUrl: string | null; website: string | null; title: string | null },
  index: CrmIndex
): CrmMatch | null {
  const hit = (r: CrmRecord | undefined, matchedBy: CrmMatch['matchedBy']): CrmMatch | null =>
    r ? { guestId: r.id, company: r.company, matchedBy, where: r.where } : null;
  const handle = channel.customUrl?.replace(/^@/, '').toLowerCase() || null;
  const domain = companyDomain(channel.website);
  const name = normaliseCompanyName(channel.title);
  return (
    hit(index.byChannelId.get(channel.channelId), 'YouTube channel') ||
    (handle ? hit(index.byHandle.get(handle), 'YouTube handle') : null) ||
    (domain ? hit(index.byDomain.get(domain), 'Website domain') : null) ||
    (name.length >= 3 ? hit(index.byName.get(name), 'Company name') : null)
  );
}
