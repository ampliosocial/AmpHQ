'use client';

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';

/**
 * The select-all checkbox in a table header. Clicking it opens a small menu:
 * this page, the whole set, rows X to Y (by the # column), or clear.
 * `allIds` must be in the same order as the # column across pages.
 */
interface SelectMenuProps {
  pageIds: string[];
  allIds: string[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  /** "companies", "leads"… used in the menu text */
  noun?: string;
}

export default function SelectMenu({ pageIds, allIds, selectedIds, onChange, noun = 'rows' }: SelectMenuProps) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const [from, setFrom] = useState('1');
  const [to, setTo] = useState('');
  const boxRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const selected = new Set(selectedIds);
  const allSelected = allIds.length > 0 && allIds.every((id) => selected.has(id));
  const pageSelected = pageIds.length > 0 && pageIds.every((id) => selected.has(id));
  const someSelected = selectedIds.length > 0;

  useLayoutEffect(() => {
    if (boxRef.current) boxRef.current.indeterminate = someSelected && !allSelected && !pageSelected;
  });

  // Fixed position, so the menu isn't cut off by the table's scroll area
  const place = () => {
    const r = boxRef.current?.getBoundingClientRect();
    if (r) setPos({ top: r.bottom + 6, left: Math.max(8, r.left - 6) });
  };

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (menuRef.current?.contains(e.target as Node) || boxRef.current?.contains(e.target as Node)) return;
      setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    const shut = () => setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    window.addEventListener('resize', shut);
    window.addEventListener('scroll', shut, true);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
      window.removeEventListener('resize', shut);
      window.removeEventListener('scroll', shut, true);
    };
  }, [open]);

  const pick = (ids: string[]) => {
    onChange(ids);
    setOpen(false);
  };

  const total = allIds.length;
  const a = Math.max(1, Math.min(total, parseInt(from, 10) || 1));
  const b = Math.max(1, Math.min(total, parseInt(to, 10) || 0));
  const rangeOk = total > 0 && (parseInt(to, 10) || 0) >= 1 && b >= a;

  const item =
    'w-full flex items-center justify-between gap-3 px-2.5 h-8 rounded-[var(--radius-sm)] text-[12.5px] text-left text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] cursor-pointer';
  const count = 'text-[11.5px] tabular-nums text-[var(--text-muted)]';
  const field =
    'w-14 h-7 px-2 rounded-[var(--radius-sm)] border text-[12px] tabular-nums text-center bg-[var(--bg-surface)] text-[var(--text-primary)] outline-none focus:border-[var(--color-primary)]';

  return (
    <>
      <input
        ref={boxRef}
        type="checkbox"
        className="custom-checkbox"
        checked={allSelected || pageSelected}
        onChange={() => {
          place();
          setTo(String(total));
          setOpen((o) => !o);
        }}
        title="Select: this page, whole set, or rows"
        aria-label="Select: this page, whole set, or rows"
      />
      {open && (
        <div
          ref={menuRef}
          role="menu"
          className="material fixed z-[200] w-[232px] p-1.5 border shadow-lg animate-in fade-in zoom-in-95 duration-100 origin-top-left text-left normal-case tracking-normal font-normal"
          style={{ top: pos.top, left: pos.left, borderColor: 'var(--border-subtle)', borderRadius: 'var(--radius-md, 12px)' }}
        >
          <button type="button" role="menuitem" className={item} onClick={() => pick(Array.from(new Set([...selectedIds, ...pageIds])))}>
            <span>This page</span>
            <span className={count}>{pageIds.length}</span>
          </button>
          <button type="button" role="menuitem" className={item} onClick={() => pick(allIds)}>
            <span>Whole set</span>
            <span className={count}>{total}</span>
          </button>

          <form
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-[12.5px] text-[var(--text-primary)]"
            onSubmit={(e) => {
              e.preventDefault();
              if (rangeOk) pick(allIds.slice(a - 1, b));
            }}
          >
            <span>#</span>
            <input
              aria-label="From row number"
              inputMode="numeric"
              className={field}
              style={{ borderColor: 'var(--border-subtle)' }}
              value={from}
              onChange={(e) => setFrom(e.target.value.replace(/\D/g, ''))}
            />
            <span className="text-[var(--text-muted)]">to</span>
            <input
              aria-label="To row number"
              inputMode="numeric"
              className={field}
              style={{ borderColor: 'var(--border-subtle)' }}
              value={to}
              onChange={(e) => setTo(e.target.value.replace(/\D/g, ''))}
              autoFocus
              onFocus={(e) => e.target.select()}
            />
            <button
              type="submit"
              disabled={!rangeOk}
              className="ml-auto h-7 px-2.5 rounded-[var(--radius-sm)] text-[11.5px] font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-default"
              style={{ backgroundColor: 'var(--color-primary)', color: 'var(--color-button-text)' }}
            >
              Select
            </button>
          </form>

          {someSelected && (
            <>
              <div className="my-1 h-px" style={{ backgroundColor: 'var(--border-subtle)' }} />
              <button type="button" role="menuitem" className={item} onClick={() => pick([])}>
                <span>Clear selection</span>
                <span className={count}>
                  {selectedIds.length} {noun}
                </span>
              </button>
            </>
          )}
        </div>
      )}
    </>
  );
}
