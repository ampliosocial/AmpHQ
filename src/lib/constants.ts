export const AUTH_DEFAULT_DOMAIN = process.env.NEXT_PUBLIC_AUTH_DOMAIN || '@ampliosocial.art';

export const APP_CONFIG = {
  name: 'AmpHQ',
  productName: 'AmpHQ',
  fullTitle: 'AmpHQ CRM | Multi-Tenant Hub',
  description: 'Enterprise podcast guest outreach and production management system for agencies.',
} as const;

export const EXTERNAL_LINKS = {
  scraperBot: process.env.NEXT_PUBLIC_SCRAPER_BOT_URL || 'https://feelz-bot.onrender.com/',
} as const;

export const BRAND_COLORS = {
  googleMail: '#ea4335',
  googleMailBg: 'rgba(234, 67, 53, 0.1)',
  googleMailSubtle: 'rgba(234, 67, 53, 0.12)',
  linkedin: '#0a66c2',
  linkedinBg: 'rgba(10, 102, 194, 0.1)',
  linkedinSubtle: 'rgba(10, 102, 194, 0.12)',
  youtube: '#ff0000',
  youtubeBg: 'rgba(255, 0, 0, 0.1)',
} as const;

export const EMAIL_SEQUENCE_STEPS = [
  { step: 1, label: 'Email 1', gapDays: 0, dayText: 'Day 1' },
  { step: 2, label: 'Email 2', gapDays: 2, dayText: 'Day 3' },
  { step: 3, label: 'Email 3', gapDays: 6, dayText: 'Day 7' },
  { step: 4, label: 'Email 4', gapDays: 13, dayText: 'Day 14' },
  { step: 5, label: 'Email 5', gapDays: 20, dayText: 'Day 21' },
] as const;

export const LINKEDIN_SEQUENCE_STEPS = [
  { step: 1, label: 'LinkedIn 1', gapDays: 0, dayText: 'Day 1' },
  { step: 2, label: 'LinkedIn 2', gapDays: 3, dayText: 'Day 4' },
  { step: 3, label: 'LinkedIn 3', gapDays: 7, dayText: 'Day 8' },
] as const;

export const ICP_TIERS = [
  { value: 'unmapped', label: 'Unmapped' },
  { value: 'editing-gap', label: 'Editing-gap' },
  { value: 'ground-zero', label: 'Ground-zero' },
  { value: 'shoot-coaching', label: 'Shoot-coaching' },
  { value: 'self-sufficient', label: 'Self-sufficient' },
];

export const OUTREACH_CHANNELS = [
  { value: 'unmapped', label: 'Unmapped' },
  { value: 'email', label: 'Email only' },
  { value: 'loom', label: 'Loom walkthrough' },
  { value: 'sample', label: 'Sample edit' },
];

export const LEAD_STATUSES = [
  { value: 'new', label: 'New', color: '#57534e', bg: 'rgba(168, 162, 158, 0.14)' },
  { value: 'sent', label: 'Sent', color: '#b45309', bg: 'rgba(217, 119, 6, 0.12)' },
  { value: 'in-talk', label: 'In-Talk', color: '#a16207', bg: 'rgba(234, 179, 8, 0.15)' },
  { value: 'meeting', label: 'Meeting set', color: '#c2410c', bg: 'rgba(234, 88, 12, 0.12)' },
  { value: 'converted', label: 'Converted', color: '#4d7c0f', bg: 'rgba(101, 163, 13, 0.14)' },
  { value: 'rejected', label: 'Rejected', color: '#be123c', bg: 'rgba(225, 29, 72, 0.12)' },
];

export const EDITOR_LEAD_STATUSES = [
  { value: 'new', label: 'New', color: '#57534e', bg: 'rgba(168, 162, 158, 0.14)' },
  { value: 'ongoing', label: 'Ongoing', color: '#b45309', bg: 'rgba(217, 119, 6, 0.12)' },
  { value: 'edited', label: 'Edited', color: '#4d7c0f', bg: 'rgba(101, 163, 13, 0.14)' },
  { value: 'dropped', label: 'Dropped', color: '#be123c', bg: 'rgba(225, 29, 72, 0.12)' },
];

export const CLIENT_STATUSES = [
  { value: 'active', label: 'Active', color: '#10b981', bg: 'rgba(16, 185, 129, 0.14)' },
  { value: 'onboarding', label: 'Onboarding', color: '#0284c7', bg: 'rgba(2, 132, 199, 0.12)' },
  { value: 'pending_payment', label: 'Pending Payment', color: '#d97706', bg: 'rgba(217, 119, 6, 0.12)' },
  { value: 'paused', label: 'Paused', color: '#78716c', bg: 'rgba(120, 113, 108, 0.14)' },
  { value: 'churned', label: 'Churned', color: '#e11d48', bg: 'rgba(225, 29, 72, 0.12)' },
];

export const POTENTIAL_OPTIONS = [
  { value: 'unmapped', label: 'Unmapped', color: '#78716c', bg: 'rgba(168, 162, 158, 0.14)' },
  { value: 'good', label: 'Good', color: '#4d7c0f', bg: 'rgba(101, 163, 13, 0.14)' },
  { value: 'special_case', label: 'Special Case', color: '#b45309', bg: 'rgba(217, 119, 6, 0.12)' },
  { value: 'bad', label: 'Bad', color: '#be123c', bg: 'rgba(225, 29, 72, 0.12)' },
];

export const CLASSIFICATION_SELECT_OPTIONS = [
  { value: 'unclassified', label: 'Unclassified', color: '#78716c', bg: 'rgba(168, 162, 158, 0.14)' },
  { value: 'A', label: 'Tier A • Podcast', color: '#4d7c0f', bg: 'rgba(101, 163, 13, 0.14)' },
  { value: 'B', label: 'Tier B • Long Form', color: '#0369a1', bg: 'rgba(2, 132, 199, 0.12)' },
  { value: 'C', label: 'Tier C • Others', color: '#dc2626', bg: 'rgba(239, 68, 68, 0.14)' },
];

export const YT_TIER_OPTIONS = [
  { value: 'all', label: 'All Tiers' },
  { value: 'A', label: 'Tier A • Podcast', badge: 'Tier A', color: '#4d7c0f', bg: 'rgba(101, 163, 13, 0.14)', border: 'rgba(101, 163, 13, 0.28)' },
  { value: 'B', label: 'Tier B • Long Form', badge: 'Tier B', color: '#0369a1', bg: 'rgba(2, 132, 199, 0.12)', border: 'rgba(2, 132, 199, 0.28)' },
  { value: 'C', label: 'Tier C • Others', badge: 'Tier C', color: '#dc2626', bg: 'rgba(239, 68, 68, 0.14)', border: 'rgba(239, 68, 68, 0.28)' },
  { value: 'unclassified', label: 'Unclassified', badge: 'Unclassified', color: '#78716c', bg: 'rgba(168, 162, 158, 0.14)', border: 'var(--border-subtle)' },
];

export const CONFIDENCE_LEVELS = ['High', 'Medium', 'Low'];

export const PIPELINE_TABS = [
  { value: 'all', label: 'Master View' },
  { value: 'unmapped', label: 'Unmapped' },
  { value: 'email', label: 'Email Only' },
  { value: 'loom', label: 'Loom Walkthrough' },
  { value: 'sample', label: 'Sample Edit' },
];

/**
 * Checks if a string value is invalid / unavailable placeholder text
 */
export function isUnavailableText(val?: unknown): boolean {
  if (!val) return true;
  const raw = String(val).trim();
  if (raw.length === 0) return true;

  // Remove protocol / symbols for clean phrase comparison
  const normalized = raw
    .toLowerCase()
    .replace(/^https?:\/\//i, '')
    .replace(/^www\./i, '')
    .replace(/[^a-z0-9]/g, ' ')
    .trim();

  if (normalized.length === 0) return true;

  const exactBlacklist = new Set([
    'no',
    'none',
    'na',
    'n a',
    'not confirmed',
    'unconfirmed',
    'not available',
    'unavailable',
    'blank',
    'nil',
    'null',
    'undefined',
    'empty',
    'pending',
    'unknown',
    'tbd',
    'tba',
    'not applicable',
    'no link',
    'no website',
    'no channel',
    'no linkedin',
    'no email',
    'no confirmed',
  ]);

  if (exactBlacklist.has(normalized)) return true;

  // Patterns implying unavailability
  if (
    normalized.startsWith('no ') ||
    normalized.startsWith('not ') ||
    normalized === '-' ||
    normalized === '--' ||
    normalized === '---' ||
    normalized.includes('not confirmed') ||
    normalized.includes('not available') ||
    normalized.includes('unconfirmed') ||
    normalized.includes('no confirmed')
  ) {
    return true;
  }

  return false;
}

/**
 * Sanitizes a URL / link field. Returns empty string if placeholder or invalid.
 */
export function sanitizeUrlValue(val?: unknown): string {
  if (!val) return '';
  const trimmed = String(val).trim();
  if (isUnavailableText(trimmed)) return '';

  // If it's pure non-alphanumeric or too short
  const withoutProtocol = trimmed.replace(/^https?:\/\//i, '').replace(/^www\./i, '').trim();
  if (withoutProtocol.length < 3 || isUnavailableText(withoutProtocol)) {
    return '';
  }

  return trimmed;
}

/**
 * Checks if a URL string is valid for rendering links in tables / UI
 */
export function isValidUrlValue(val?: string | null): boolean {
  if (!val) return false;
  return sanitizeUrlValue(val).length > 0;
}
