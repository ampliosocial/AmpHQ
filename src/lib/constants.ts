export const AUTH_DEFAULT_DOMAIN = process.env.NEXT_PUBLIC_AUTH_DOMAIN || '@amphq.com';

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
  { value: 'new', label: 'New', color: 'var(--text-secondary)', bg: 'var(--bg-surface-hover)' },
  { value: 'sent', label: 'Sent', color: '#6366f1', bg: 'rgba(99, 102, 241, 0.1)' },
  { value: 'in-talk', label: 'In-Talk', color: '#eab308', bg: 'rgba(234, 179, 8, 0.12)' },
  { value: 'meeting', label: 'Meeting set', color: '#f97316', bg: 'rgba(249, 115, 22, 0.12)' },
  { value: 'converted', label: 'Converted', color: '#10b981', bg: 'rgba(16, 185, 129, 0.12)' },
  { value: 'rejected', label: 'Rejected', color: '#ef4444', bg: 'rgba(239, 68, 68, 0.12)' },
];

export const EDITOR_LEAD_STATUSES = [
  { value: 'new', label: 'New', color: 'var(--text-secondary)', bg: 'var(--bg-surface-hover)' },
  { value: 'ongoing', label: 'Ongoing', color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.1)' },
  { value: 'edited', label: 'Edited', color: '#10b981', bg: 'rgba(16, 185, 129, 0.1)' },
  { value: 'dropped', label: 'Dropped', color: '#ef4444', bg: 'rgba(239, 68, 68, 0.1)' },
];

export const POTENTIAL_OPTIONS = [
  { value: 'unmapped', label: 'Unmapped', color: 'var(--text-secondary)', bg: 'var(--bg-surface-hover)' },
  { value: 'good', label: 'Good', color: '#10b981', bg: 'rgba(16, 185, 129, 0.12)' },
  { value: 'special_case', label: 'Special Case', color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.12)' },
  { value: 'bad', label: 'Bad', color: '#ef4444', bg: 'rgba(239, 68, 68, 0.12)' },
];

export const CLASSIFICATION_SELECT_OPTIONS = [
  { value: 'unclassified', label: 'Unclassified', color: 'var(--text-muted)', bg: 'var(--bg-app)' },
  { value: 'A', label: 'Tier A • Podcast', color: '#10b981', bg: 'rgba(16, 185, 129, 0.12)' },
  { value: 'B', label: 'Tier B • Long Form', color: '#3b82f6', bg: 'rgba(59, 130, 246, 0.12)' },
  { value: 'C', label: 'Tier C • Others', color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.12)' },
];

export const YT_TIER_OPTIONS = [
  { value: 'all', label: 'All Tiers' },
  { value: 'A', label: 'Tier A • Podcast', badge: 'Tier A', color: '#10b981', bg: 'rgba(16, 185, 129, 0.12)', border: 'rgba(16, 185, 129, 0.3)' },
  { value: 'B', label: 'Tier B • Long Form', badge: 'Tier B', color: '#3b82f6', bg: 'rgba(59, 130, 246, 0.12)', border: 'rgba(59, 130, 246, 0.3)' },
  { value: 'C', label: 'Tier C • Others', badge: 'Tier C', color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.12)', border: 'rgba(245, 158, 11, 0.3)' },
  { value: 'unclassified', label: 'Unclassified', badge: 'Unclassified', color: 'var(--text-muted)', bg: 'var(--bg-surface)', border: 'var(--border-subtle)' },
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
