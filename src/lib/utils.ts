import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function isRealUrl(v?: string | null): boolean {
  return /^https?:\/\//i.test((v || '').trim());
}

export function cleanLink(v?: string | null): string {
  const str = (v || '').trim();
  if (!str) return '';
  if (isRealUrl(str)) return str;
  const lower = str.toLowerCase();
  const junkStarts = ['no', 'n/a', 'na', 'none', 'not confirmed', 'unconfirmed', 'tbd', '-', '--', 'unknown'];
  for (const item of junkStarts) {
    if (lower === item || lower.indexOf(item) === 0) return '';
  }
  return '';
}

export function nextGap(touchCount: number): number | null {
  if (touchCount === 1) return 3;
  if (touchCount === 2) return 4;
  if (touchCount === 3) return 7;
  return null;
}

export function lastTouch(touches: string[] = []): string | null {
  if (!touches.length) return null;
  return touches.reduce((a, b) => (new Date(b) > new Date(a) ? b : a));
}

export function isDue(touches: string[] = [], status: string): boolean {
  const l = lastTouch(touches);
  if (!l) return false;
  if (status === 'closed' || status === 'passed') return false;
  const gap = nextGap(touches.length);
  if (gap === null) return false;
  const days = (Date.now() - new Date(l).getTime()) / 86400000;
  return days >= gap;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatDate(dateString?: string | null): string {
  if (!dateString) return '—';
  try {
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return '—';
    const month = MONTHS[d.getUTCMonth()];
    const day = d.getUTCDate();
    const year = d.getUTCFullYear();
    return `${month} ${day}, ${year}`;
  } catch {
    return '—';
  }
}

export function formatCompactNumber(num?: number | null): string {
  if (num === undefined || num === null || isNaN(num)) return '—';
  if (num === 0) return '0';
  if (num >= 1_000_000) {
    const formatted = (num / 1_000_000).toFixed(1);
    return formatted.endsWith('.0') ? `${formatted.slice(0, -2)}M` : `${formatted}M`;
  }
  if (num >= 1_000) {
    const formatted = (num / 1_000).toFixed(1);
    return formatted.endsWith('.0') ? `${formatted.slice(0, -2)}K` : `${formatted}K`;
  }
  return num.toLocaleString();
}

