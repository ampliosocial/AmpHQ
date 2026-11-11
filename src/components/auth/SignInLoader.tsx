'use client';

import React, { useEffect, useState } from 'react';
import { Logo } from '@/components/ui/Logo';

/**
 * Full-screen sign-in loader in the Amplio Social style: the "A" mark, a thin
 * cream line and a percentage. Progress eases towards 92% while the sign-in
 * and first page load happen, so it always shows movement; the next page
 * replaces it as soon as it is ready.
 */
export default function SignInLoader() {
  const [pct, setPct] = useState(0);

  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const step = (now: number) => {
      const t = now - start;
      setPct(Math.round(92 * (1 - Math.exp(-t / 1400))));
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center animate-in fade-in duration-200"
      style={{ background: '#323231' }}
      role="status"
      aria-live="polite"
    >
      <div className="amp-signin-mark">
        <Logo size={64} fill="#fffaf5" />
      </div>
      <div className="mt-8 w-[180px]">
        <div className="h-px w-full overflow-hidden" style={{ background: 'rgba(255, 250, 245, 0.16)' }}>
          <div
            className="h-full origin-left"
            style={{ background: '#fffaf5', transform: `scaleX(${pct / 100})`, transition: 'transform 120ms linear' }}
          />
        </div>
        <div
          className="mt-2 text-right tabular"
          style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', color: 'rgba(255, 250, 245, 0.75)' }}
        >
          {pct}%
        </div>
      </div>
      <span className="sr-only">Signing you in</span>
    </div>
  );
}
