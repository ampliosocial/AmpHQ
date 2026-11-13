'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { SFIcon, sfBolt } from '@/components/icons';
import { getOpporaBalanceAction } from '@/actions/opporaPeople';

/** Fired by Find People after a run with the new balance (see FindPeopleModal). */
const OPPORA_CREDITS_EVENT = 'amphq:oppora-credits';
const REFRESH_MS = 5 * 60 * 1000;

/** Oppora data credits left, shown in the sidebar. Hidden when Oppora isn't connected. */
export default function OpporaCredits({ collapsed }: { collapsed: boolean }) {
  const [remaining, setRemaining] = useState<number | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'unavailable'>('loading');

  const refresh = useCallback(async () => {
    let res: Awaited<ReturnType<typeof getOpporaBalanceAction>>;
    try {
      res = await getOpporaBalanceAction();
    } catch {
      return; // Offline or the laptop just woke up: keep the last number, try again next tick
    }
    if (res.success && res.remaining !== null) {
      setRemaining(res.remaining);
      setState('ready');
    } else {
      setState((s) => (s === 'ready' ? s : 'unavailable'));
    }
  }, []);

  useEffect(() => {
    const first = setTimeout(refresh, 0);
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') refresh();
    }, REFRESH_MS);
    const onUpdate = (e: Event) => {
      const value = (e as CustomEvent<number>).detail;
      if (typeof value === 'number') {
        setRemaining(value);
        setState('ready');
      }
    };
    window.addEventListener(OPPORA_CREDITS_EVENT, onUpdate);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      window.removeEventListener(OPPORA_CREDITS_EVENT, onUpdate);
    };
  }, [refresh]);

  if (state === 'unavailable') return null;

  const value = state === 'loading' || remaining === null ? '…' : Number.isFinite(remaining) ? remaining.toLocaleString('en-US') : 'Unlimited';
  const label = `Oppora data credits left: ${value}`;

  return (
    <div
      className="flex items-center gap-2.5 h-8 px-2 rounded-[var(--radius-md)] mb-1.5"
      title={label}
      aria-label={label}
      role="status"
    >
      <div className="w-4 h-4 flex-none flex items-center justify-center" style={{ color: 'var(--color-primary)' }}>
        <SFIcon icon={sfBolt} className="w-3.5 h-3.5" />
      </div>
      <div
        className={`flex items-baseline justify-between gap-2 flex-1 min-w-0 transition-opacity duration-200 ${
          collapsed ? 'opacity-0 pointer-events-none' : 'opacity-100'
        }`}
      >
        <span className="whitespace-nowrap font-medium-12 text-[var(--text-secondary)]">Oppora credits</span>
        <span className="font-semibold-12 tabular-nums text-[var(--text-primary)]">{value}</span>
      </div>
    </div>
  );
}
