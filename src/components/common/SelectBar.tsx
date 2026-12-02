'use client';

import React, { useState } from 'react';

const HINT = 'Select rows by number, e.g. 1 to 30. The numbers are the # column of the list as it is filtered now.';

/** Rows [from] to [to] Select: ticks exactly those rows of the current list (every page). */
function RangeBox({ total, onRange }: { total: number; onRange: (lo: number, hi: number) => void }) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const num = (v: string) => (/^\d+$/.test(v.trim()) ? Number(v) : NaN);
  const a = num(from);
  const b = num(to);
  const ok = Number.isFinite(a) && Number.isFinite(b) && a >= 1 && b >= 1;
  const apply = () => {
    if (!ok) return;
    const lo = Math.min(total, Math.max(1, Math.min(a, b)));
    const hi = Math.min(total, Math.max(1, Math.max(a, b)));
    setFrom(String(lo));
    setTo(String(hi));
    onRange(lo - 1, hi - 1);
  };
  const box =
    'w-14 h-7 px-2 rounded-[7px] border text-[12px] text-center bg-[var(--bg-surface)] text-[var(--text-primary)] tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none';
  return (
    <span className="inline-flex items-center gap-1.5 text-[12px] text-[var(--text-secondary)]" title={HINT}>
      <span>Rows</span>
      <input
        type="number"
        inputMode="numeric"
        min={1}
        max={total}
        value={from}
        placeholder="1"
        aria-label="From row number"
        onChange={(e) => setFrom(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && apply()}
        className={box}
        style={{ borderColor: 'var(--border-subtle)' }}
      />
      <span>to</span>
      <input
        type="number"
        inputMode="numeric"
        min={1}
        max={total}
        value={to}
        placeholder={String(total)}
        aria-label="To row number"
        onChange={(e) => setTo(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && apply()}
        className={box}
        style={{ borderColor: 'var(--border-subtle)' }}
      />
      <button
        type="button"
        disabled={!ok}
        onClick={apply}
        className="h-7 px-2.5 rounded-[7px] text-[12px] font-medium cursor-pointer disabled:opacity-40 disabled:cursor-default hover:bg-[var(--bg-surface-hover)]"
        style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-primary)' }}
      >
        Select
      </button>
    </span>
  );
}

interface Props {
  selected: number;
  total: number;
  onAll: () => void;
  onNone: () => void;
  onRange?: (lo: number, hi: number) => void;
  children?: React.ReactNode;
}

/** Above a table: how many are ticked, Select all, Deselect all, a row-number range, and the actions for the ticked rows. */
export default function SelectBar({ selected, total, onAll, onNone, onRange, children }: Props) {
  const link = 'inline-flex items-center gap-1 text-[12px] cursor-pointer disabled:opacity-40 disabled:cursor-default hover:text-[var(--text-primary)]';
  return (
    <div className="flex items-center gap-3 flex-wrap px-3.5 py-2 border-b text-[12px]" style={{ borderColor: 'var(--border-subtle)', backgroundColor: selected ? 'rgba(29,158,117,0.05)' : 'transparent' }}>
      <span className="text-[var(--text-secondary)] min-w-[86px]">
        {selected ? (
          <>
            <b className="font-semibold text-[var(--text-primary)]">{selected.toLocaleString()}</b> selected
          </>
        ) : (
          'None selected'
        )}
      </span>
      <button type="button" className={`${link} text-[var(--text-secondary)]`} disabled={!total || selected === total} onClick={onAll}>
        <span aria-hidden className="inline-block w-3 h-3 rounded-[3px] border border-current" /> Select all {total.toLocaleString()}
      </button>
      <button type="button" className={`${link} text-[var(--text-secondary)]`} disabled={!selected} onClick={onNone}>
        Deselect all
      </button>
      {onRange && total > 0 && <RangeBox total={total} onRange={onRange} />}
      <span className="grow" />
      {children}
    </div>
  );
}
