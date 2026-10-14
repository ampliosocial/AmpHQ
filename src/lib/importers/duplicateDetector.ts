import { Guest } from '@/types/crm';

export interface DuplicateDetectionResult {
  hasDuplicates: boolean;
  duplicateLeads: (Partial<Guest> & { matchedReason?: string })[];
  nonDuplicateLeads: Partial<Guest>[];
}

const GENERIC_COMPANY_PLACEHOLDERS = new Set([
  'n/a',
  'na',
  'none',
  '-',
  '--',
  '---',
  'unknown',
  'null',
  'undefined',
  'podcast',
  'youtube',
  'channel',
  'company',
  'self-employed',
  'freelancer',
  'owner',
]);

export function normalizeYoutubeUrl(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim().toLowerCase();
  if (!trimmed) return '';

  // Extract handle (@username)
  const handleMatch = trimmed.match(/@([a-z0-9_.-]+)/);
  if (handleMatch) {
    return `@${handleMatch[1]}`;
  }

  // Extract channel ID (UC...)
  const channelMatch = trimmed.match(/\/channel\/(uc[a-z0-9_-]+)/);
  if (channelMatch) {
    return channelMatch[1];
  }

  // Extract custom or user URL (/c/username or /user/username)
  const customMatch = trimmed.match(/\/(?:c|user)\/([a-z0-9_.-]+)/);
  if (customMatch) {
    return `/c/${customMatch[1]}`;
  }

  // Fallback: strip protocol, www, trailing slashes, query params, and common subpaths
  return trimmed
    .replace(/\?.*$/, '')
    .replace(/^https?:\/\//, '')
    .replace(/^(?:www|m)\./, '')
    .replace(/\/(?:videos|featured|about|shorts|community|playlists|streams|podcasts)\/?$/, '')
    .replace(/\/+$/, '');
}

export function normalizeWebsiteUrl(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim().toLowerCase();
  if (!trimmed) return '';

  return trimmed
    .replace(/\?.*$/, '')
    .replace(/#.*$/, '')
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/\/+$/, '');
}

export function normalizeEmail(email?: string): string {
  if (!email) return '';
  return email.trim().toLowerCase();
}

export function normalizeLinkedinUrl(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim().toLowerCase();
  if (!trimmed) return '';

  return trimmed
    .replace(/\?.*$/, '')
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/\/+$/, '');
}

export function normalizeCompanyName(company?: string): string {
  if (!company) return '';
  const trimmed = company.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!trimmed || trimmed.length < 2 || GENERIC_COMPANY_PLACEHOLDERS.has(trimmed)) {
    return '';
  }
  return trimmed;
}

/**
 * Checks an array of incoming leads against both:
 * 1. Existing database leads in the pipeline
 * 2. Earlier rows in the incoming batch (within-file duplicates)
 */
export function detectDuplicateLeads(
  incomingLeads: Partial<Guest>[],
  existingLeads: Guest[],
  pipelineType: 'yt_sorting' | 'lead' | 'client_lead' = 'lead'
): DuplicateDetectionResult {
  const isYt = pipelineType === 'yt_sorting';

  // Seed lookup registries with existing database leads
  const seenYoutubes = new Map<string, string>();
  const seenWebsites = new Map<string, string>();
  const seenEmails = new Map<string, string>();
  const seenLinkedins = new Map<string, string>();
  const seenCompanies = new Map<string, string>();

  for (const g of existingLeads) {
    const label = g.company || g.name || 'Existing Lead';
    if (g.youtube) {
      const normYt = normalizeYoutubeUrl(g.youtube);
      if (normYt && !seenYoutubes.has(normYt)) seenYoutubes.set(normYt, label);
    }
    if (g.website) {
      const normWs = normalizeWebsiteUrl(g.website);
      if (normWs && !seenWebsites.has(normWs)) seenWebsites.set(normWs, label);
    }
    if (g.email) {
      const normEm = normalizeEmail(g.email);
      if (normEm && !seenEmails.has(normEm)) seenEmails.set(normEm, label);
    }
    if (g.linkedin) {
      const normLi = normalizeLinkedinUrl(g.linkedin);
      if (normLi && !seenLinkedins.has(normLi)) seenLinkedins.set(normLi, label);
    }
    if (g.company) {
      const normCo = normalizeCompanyName(g.company);
      if (normCo && !seenCompanies.has(normCo)) seenCompanies.set(normCo, label);
    }
  }

  const duplicateLeads: (Partial<Guest> & { matchedReason?: string })[] = [];
  const nonDuplicateLeads: Partial<Guest>[] = [];

  for (let i = 0; i < incomingLeads.length; i++) {
    const lead = incomingLeads[i];
    let matchedReason = '';

    const normYt = normalizeYoutubeUrl(lead.youtube);
    const normWs = normalizeWebsiteUrl(lead.website);
    const normEm = normalizeEmail(lead.email);
    const normLi = normalizeLinkedinUrl(lead.linkedin);
    const normCo = normalizeCompanyName(lead.company);

    if (isYt) {
      // In YouTube Sorting mode, priority is YouTube channel, then website, linkedin, and company
      if (normYt && seenYoutubes.has(normYt)) {
        matchedReason = `YouTube (${normYt}) already in system (${seenYoutubes.get(normYt)})`;
      } else if (normWs && seenWebsites.has(normWs)) {
        matchedReason = `Website (${normWs}) already exists (${seenWebsites.get(normWs)})`;
      } else if (normLi && seenLinkedins.has(normLi)) {
        matchedReason = `LinkedIn already exists (${seenLinkedins.get(normLi)})`;
      } else if (normCo && seenCompanies.has(normCo)) {
        matchedReason = `Company "${lead.company}" already exists (${seenCompanies.get(normCo)})`;
      }
    } else {
      // In Lead / Outreach mode:
      // A company can have multiple people.
      // A person is duplicate if their Email or personal LinkedIn profile already exists.
      // A company-only entry (no person email and name matches company name or role is empty)
      // is duplicate if the company already exists.
      const isPersonRow = Boolean(
        lead.email ||
        (lead.role && lead.role.trim().length > 0) ||
        (lead.name && lead.company && lead.name.trim().toLowerCase() !== lead.company.trim().toLowerCase())
      );

      if (normEm && seenEmails.has(normEm)) {
        matchedReason = `Email (${normEm}) already in system (${seenEmails.get(normEm)})`;
      } else if (normLi && seenLinkedins.has(normLi)) {
        matchedReason = `LinkedIn profile already exists (${seenLinkedins.get(normLi)})`;
      } else if (!isPersonRow) {
        // Pure company entry (e.g. from company-level file)
        if (normWs && seenWebsites.has(normWs)) {
          matchedReason = `Website (${normWs}) already exists (${seenWebsites.get(normWs)})`;
        } else if (normCo && seenCompanies.has(normCo)) {
          matchedReason = `Company "${lead.company}" already exists (${seenCompanies.get(normCo)})`;
        }
      }
    }

    if (matchedReason) {
      duplicateLeads.push({
        ...lead,
        matchedReason,
      });
    } else {
      nonDuplicateLeads.push(lead);
      // Register this newly accepted row so subsequent duplicate rows in the SAME batch are also caught
      const batchLabel = `Row #${i + 2} in this file`;
      if (normYt && !seenYoutubes.has(normYt)) seenYoutubes.set(normYt, batchLabel);
      if (normWs && !seenWebsites.has(normWs)) seenWebsites.set(normWs, batchLabel);
      if (normEm && !seenEmails.has(normEm)) seenEmails.set(normEm, batchLabel);
      if (normLi && !seenLinkedins.has(normLi)) seenLinkedins.set(normLi, batchLabel);
      if (normCo && !seenCompanies.has(normCo)) seenCompanies.set(normCo, batchLabel);
    }
  }

  return {
    hasDuplicates: duplicateLeads.length > 0,
    duplicateLeads,
    nonDuplicateLeads,
  };
}
