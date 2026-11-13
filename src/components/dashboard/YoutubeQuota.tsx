'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { SFIcon, sfPlayFill } from '@/components/icons';
import { getYoutubeQuotaAction } from '@/actions/youtubeQuota';

const REFRESH_MS = 5 * 60 * 1000;

/**
 * YouTube Data API quota left today, shown in the sidebar above Oppora credits.
 * Counted by the app (Google has no way to read it); resets at midnight Pacific.
 * Hidden until supabase/api_usage.sql has been run.
 */
export default function YoutubeQuota({ collapsed }: { collapsed: boolean }) {
  const [usage, setUsage] = useState<{ used: number; limit: number } | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'unavailable'>('loading');

  const refresh = useCallback(async () => {
    let res: Awaited<ReturnType<typeof getYoutubeQuotaAction>>;
    try {
      res = await getYoutubeQuotaAction();
    } catch {
      return; // Offline or the laptop just woke up: keep the last number, try again next tick
    }
    if (res.ready) {
      setUsage({ used: res.used, limit: res.limit });
      setState('ready');
    } else {
      setState((s) => (s === 'ready' ? s : 'unavailable'));
    }
  }, []);

  useEffect(() => {
    const first = setTimeout(refresh, 0);
    const tick = () => document.visibilityState === 'visible' && refresh();
    const timer = setInterval(tick, REFRESH_MS);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [refresh]);

  if (state === 'unavailable') return null;

  const left = usage ? Math.max(0, usage.limit - usage.used) : null;
  const value = left === null ? '…' : left === 0 ? 'Used up' : left.toLocaleString('en-US');
  const low = usage !== null && left !== null && left < usage.limit * 0.1;
  const label = usage
    ? `YouTube API quota left today: ${left === 0 ? 'none' : value} of ${usage.limit.toLocaleString('en-US')} units. ` +
      `Counted from AmpHQ's own calls; anything else using the same API key is not seen until YouTube says the quota is used up. ` +
      `Resets at midnight Pacific time (1:30 pm IST; 12:30 pm IST in US summer).`
    : 'YouTube API quota left today';

  return (
    <div className="flex items-center gap-2.5 h-8 px-2 rounded-[var(--radius-md)]" title={label} aria-label={label} role="status">
      <div className="w-4 h-4 flex-none flex items-center justify-center" style={{ color: '#d64541' }}>
        <SFIcon icon={sfPlayFill} className="w-3.5 h-3.5" />
      </div>
      <div
        className={`flex items-baseline justify-between gap-2 flex-1 min-w-0 transition-opacity duration-200 ${
          collapsed ? 'opacity-0 pointer-events-none' : 'opacity-100'
        }`}
      >
        <span className="whitespace-nowrap font-medium-12 text-[var(--text-secondary)]">YouTube quota</span>
        <span className="font-semibold-12 tabular-nums" style={{ color: low ? '#d64541' : 'var(--text-primary)' }}>
          {value}
        </span>
      </div>
    </div>
  );
}
