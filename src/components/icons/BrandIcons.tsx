import React from 'react';

/**
 * Brand marks for the social columns. The shape uses currentColor, so the
 * existing link colours still apply (YouTube red, LinkedIn blue) and the
 * "no link" state stays grey. Inline SVG: no extra requests, no new package.
 */
type IconProps = { className?: string };

export function YouTubeIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden data-brand="youtube">
      <rect x="1.5" y="4.5" width="21" height="15" rx="4.5" fill="currentColor" />
      <path d="M10 9.2v5.6l4.8-2.8z" fill="#fff" />
    </svg>
  );
}

export function LinkedInIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden data-brand="linkedin">
      <rect x="2" y="2" width="20" height="20" rx="4.5" fill="currentColor" />
      <path
        fill="#fff"
        d="M7.1 9.6h2.3V17H7.1zM8.25 6a1.33 1.33 0 1 1 0 2.66 1.33 1.33 0 0 1 0-2.66M10.9 9.6h2.2v1h.03c.3-.58 1.06-1.2 2.18-1.2 2.33 0 2.76 1.53 2.76 3.53V17h-2.3v-3.6c0-.86-.02-1.97-1.2-1.97-1.2 0-1.38.94-1.38 1.9V17h-2.3z"
      />
    </svg>
  );
}

/** Sales Navigator: a compass, drawn in the current colour on a clear background. */
export function SalesNavigatorIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden data-brand="sales-navigator" fill="none">
      <circle cx="12" cy="12" r="9.25" stroke="currentColor" strokeWidth="1.9" />
      <path d="M15.6 8.4 13.1 13.1 8.4 15.6 10.9 10.9Z" fill="currentColor" />
      <path d="M10.9 10.9 13.1 13.1" stroke="#fff" strokeWidth="1.1" strokeLinecap="round" />
    </svg>
  );
}

export function WebsiteIcon({ className }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      aria-hidden
      data-brand="web"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z" />
    </svg>
  );
}

export function InstagramIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden data-brand="instagram">
      <rect x="2" y="2" width="20" height="20" rx="6" fill="currentColor" />
      <rect x="6.2" y="6.2" width="11.6" height="11.6" rx="3.6" fill="none" stroke="#fff" strokeWidth="1.8" />
      <circle cx="12" cy="12" r="2.9" fill="none" stroke="#fff" strokeWidth="1.8" />
      <circle cx="16.4" cy="7.6" r="1" fill="#fff" />
    </svg>
  );
}

export function TikTokIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden data-brand="tiktok">
      <rect x="2" y="2" width="20" height="20" rx="5" fill="currentColor" />
      <path
        fill="#fff"
        d="M14.2 5.5h2.1c.15 1.45 1.1 2.55 2.5 2.75v2.1c-.95.02-1.85-.25-2.6-.75v4.55a4.05 4.05 0 1 1-4.05-4.05c.2 0 .4.02.6.05v2.15a1.95 1.95 0 1 0 1.45 1.85z"
      />
    </svg>
  );
}

export function XIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden data-brand="x">
      <rect x="2" y="2" width="20" height="20" rx="5" fill="currentColor" />
      <path fill="#fff" d="M7 6.5h2.9l2.6 3.6 3-3.6h1.6l-3.9 4.6 4.3 6.4h-2.9l-2.9-4-3.4 4H6.8l4.4-5z" />
    </svg>
  );
}

export function PodcastIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden data-brand="podcast">
      <rect x="2" y="2" width="20" height="20" rx="5.5" fill="currentColor" />
      <rect x="10.1" y="5.6" width="3.8" height="7.2" rx="1.9" fill="#fff" />
      <path d="M7.9 11.4a4.1 4.1 0 0 0 8.2 0M12 15.5v2.6" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

/** Brand colour for each platform the calendar knows. */
export const PLATFORM_BRAND: Record<string, { label: string; color: string }> = {
  youtube: { label: 'YouTube', color: '#e0302a' },
  instagram: { label: 'Instagram', color: '#d6377e' },
  tiktok: { label: 'TikTok', color: '#111111' },
  linkedin: { label: 'LinkedIn', color: '#0a66c2' },
  x: { label: 'X', color: '#111111' },
  podcast: { label: 'Podcast', color: '#8b5cc7' },
};

/** The platform's logo in its brand colour (falls back to a globe). */
export function PlatformIcon({ platform, className = 'w-4 h-4' }: { platform: string; className?: string }) {
  const key = (platform || '').toLowerCase();
  const color = PLATFORM_BRAND[key]?.color || '#5c5853';
  const Icon =
    key === 'youtube' ? YouTubeIcon
    : key === 'instagram' ? InstagramIcon
    : key === 'tiktok' ? TikTokIcon
    : key === 'linkedin' ? LinkedInIcon
    : key === 'x' || key === 'twitter' ? XIcon
    : key === 'podcast' || key === 'spotify' ? PodcastIcon
    : WebsiteIcon;
  return (
    <span style={{ color }} className="inline-flex shrink-0" title={PLATFORM_BRAND[key]?.label || platform}>
      <Icon className={className} />
    </span>
  );
}