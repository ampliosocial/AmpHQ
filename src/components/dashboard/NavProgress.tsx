'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Thin progress bar at the top of the window that starts the instant an
 * internal link is clicked and finishes when the new page is shown. The
 * click itself is never intercepted; this only gives feedback while the
 * server responds, so a slow response no longer feels like a frozen button.
 */
export default function NavProgress() {
  const pathname = usePathname();
  const [active, setActive] = useState(false);
  const startHref = useRef('');
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const stop = () => {
    setActive(false);
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
  };

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      startHref.current = window.location.href;
      setActive(true);
      if (timer.current) clearInterval(timer.current);
      const startedAt = Date.now();
      // Finish when the address changes (covers ?set= switches) or after 15 s as a safety net
      timer.current = setInterval(() => {
        if (window.location.href !== startHref.current || Date.now() - startedAt > 15000) stop();
      }, 150);
    };
    document.addEventListener('click', onClick, true);
    return () => {
      document.removeEventListener('click', onClick, true);
      if (timer.current) clearInterval(timer.current);
    };
  }, []);

  useEffect(() => {
    stop();
  }, [pathname]);

  return <div className={`amp-navbar-progress ${active ? 'is-active' : ''}`} aria-hidden />;
}
