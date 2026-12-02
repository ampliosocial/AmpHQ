/** Display helpers for the Radar table, worded as in Feelz Bot's Radar page. */

export const KIND: Record<string, { label: string; bg: string; fg: string }> = {
  company: { label: 'Company', bg: 'rgba(55, 138, 221, 0.13)', fg: '#1d5fa5' },
  professional: { label: 'Professional', bg: 'rgba(127, 119, 221, 0.14)', fg: '#534ab7' },
  creator: { label: 'Creator', bg: 'rgba(29, 158, 117, 0.13)', fg: '#0f6e56' },
  unclear: { label: 'Unclear', bg: 'rgba(239, 159, 39, 0.17)', fg: '#854f0b' },
};

export const TIER: Record<string, { label: string; title: string; color: string }> = {
  A: { label: 'A · Podcast', title: 'Tier A: podcast or guest-interview show', color: '#1d5fa5' },
  B: { label: 'B · Long form', title: 'Tier B: long-form, webinars, interviews', color: '#6b46c1' },
  C: { label: 'C · Others', title: 'Tier C: talking heads, tutorials, other videos', color: '#b45309' },
};

/** 950 -> "950", 1300 -> "1.3k", 12400 -> "12k", 2_100_000 -> "2.1M" */
export const compact = (n: number | null | undefined): string => {
  if (n == null) return '';
  if (n >= 1e6) return `${(n / 1e6).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 1e4) return `${Math.round(n / 1e3)}k`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1).replace(/\.0$/, '')}k`;
  return String(n);
};

export const rhythmLabel = (r: string): string =>
  ({ 'multiple a week': '2+ a week' } as Record<string, string>)[(r || '').toLowerCase()] || (r || '').toLowerCase() || '—';

export const lastLabel = (days: number | null, text: string): string => {
  if (days == null) return text || '—';
  if (days === 0) return 'today';
  return `${days} d ago`;
};

export const initial = (name: string) => (name || '?').replace(/^the\s+/i, '').slice(0, 1).toUpperCase();
