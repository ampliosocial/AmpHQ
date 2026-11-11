'use client';

import React, { useEffect, useState } from 'react';
import { useTheme } from 'next-themes';

function SunIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" aria-hidden>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4" />
    </svg>
  );
}

function MoonIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" />
    </svg>
  );
}

/**
 * Light / Dark switch for the sidebar footer. The choice is remembered per
 * browser by next-themes (already part of the app). Renders a neutral
 * placeholder until mounted so server and browser HTML match.
 */
export default function ThemeToggle({ collapsed }: { collapsed: boolean }) {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const isDark = mounted && resolvedTheme === 'dark';

  if (collapsed) {
    return (
      <button
        type="button"
        onClick={() => setTheme(isDark ? 'light' : 'dark')}
        className="amp-theme-toggle-single mx-auto w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer"
        title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
        aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      >
        {isDark ? <SunIcon className="w-4 h-4" /> : <MoonIcon className="w-4 h-4" />}
      </button>
    );
  }

  return (
    <div className="amp-theme-toggle" role="radiogroup" aria-label="Theme">
      <button
        type="button"
        role="radio"
        aria-checked={mounted && !isDark}
        data-active={mounted && !isDark}
        onClick={() => setTheme('light')}
        className="cursor-pointer"
      >
        <SunIcon className="w-3.5 h-3.5" />
        <span>Light</span>
      </button>
      <button
        type="button"
        role="radio"
        aria-checked={isDark}
        data-active={isDark}
        onClick={() => setTheme('dark')}
        className="cursor-pointer"
      >
        <MoonIcon className="w-3.5 h-3.5" />
        <span>Dark</span>
      </button>
    </div>
  );
}
