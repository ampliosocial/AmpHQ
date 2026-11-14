'use client';

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { SFIcon, sfChevronDown, sfArrowDownToLine, sfEnvelope } from '@/components/icons';

/** What the Prime POC header needs to tick founders and run Find emails. */
export interface FounderBulk {
  /** Named founders not yet in the People tab, across every page of the view. */
  selectableCount: number;
  companyCount: number;
  selectedCount: number;
  onToggleAll: (checked: boolean) => void;
  onFindSelected: () => void;
  onFindAll: () => void;
  onDownload: () => void;
}

const GREEN = '#16a34a';

/**
 * The Prime POC column header: a select-all tick, the label, and one Find emails button whose menu offers
 * Find email for selected, Find email for all founders and Download founders list.
 */
export default function PrimePocHeader({ bulk }: { bulk?: FounderBulk }) {
  const boxRef = useRef<HTMLInputElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });

  const selected = bulk?.selectedCount ?? 0;
  const total = bulk?.selectableCount ?? 0;

  useLayoutEffect(() => {
    if (boxRef.current) boxRef.current.indeterminate = selected > 0 && selected < total;
  });

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (menuRef.current?.contains(e.target as Node) || btnRef.current?.contains(e.target as Node)) return;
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

  if (!bulk) {
    return <span className="font-caps-medium-12">Prime POC</span>;
  }

  const toggleMenu = () => {
    const r = btnRef.current?.getBoundingClientRect();
    if (r) setPos({ top: r.bottom + 6, left: Math.max(8, Math.min(window.innerWidth - 288, r.right - 272)) });
    setOpen((o) => !o);
  };

  const item =
    'w-full flex items-start gap-2.5 text-left px-2.5 py-2 rounded-[var(--radius-sm)] cursor-pointer hover:bg-[var(--bg-surface-hover)] disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-transparent';

  return (
    <div className="@container flex items-center gap-2 min-w-0 pl-[10px]">
      <span className="flex-none w-4 h-4 inline-flex items-center justify-center">
        <input
          ref={boxRef}
          type="checkbox"
          checked={total > 0 && selected === total}
          disabled={total === 0}
          onChange={(e) => bulk.onToggleAll(e.target.checked)}
          aria-label="Select every founder with a name"
          title="Select every founder with a name"
          className="w-[15px] h-[15px] m-0 cursor-pointer accent-[#16a34a] disabled:cursor-not-allowed"
        />
      </span>
      <span className="font-caps-medium-12 mr-auto whitespace-nowrap">Prime POC</span>
      <button
        ref={btnRef}
        type="button"
        onClick={toggleMenu}
        className="flex-none inline-flex items-center gap-1.5 h-[28px] px-2.5 rounded-[8px] border text-[11.5px] font-semibold normal-case tracking-normal cursor-pointer transition-colors hover:bg-[rgba(22,163,74,0.18)] active:scale-[0.97]"
        style={{ borderColor: GREEN, backgroundColor: 'rgba(22, 163, 74, 0.1)', color: '#15803d' }}
        aria-haspopup="menu"
        aria-expanded={open}
        title="Find emails for the founders"
      >
        <SFIcon icon={sfEnvelope} className="w-3.5 h-3.5" />
        <span className="@max-[230px]:hidden">Find emails</span>
        {selected > 0 && (
          <span className="min-w-4 px-1 rounded-full text-center text-[10.5px] leading-4 text-white" style={{ backgroundColor: GREEN }}>
            {selected}
          </span>
        )}
        <SFIcon icon={sfChevronDown} className="w-2.5 h-2.5" />
      </button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            className="material fixed z-[200] w-[272px] p-1.5 border shadow-lg animate-in fade-in zoom-in-95 duration-100 origin-top-right text-left normal-case tracking-normal font-normal"
            style={{ top: pos.top, left: pos.left, borderColor: 'var(--border-subtle)', borderRadius: 'var(--radius-md, 12px)' }}
          >
            <button
              type="button"
              role="menuitem"
              disabled={selected === 0}
              className={item}
              onClick={() => {
                setOpen(false);
                bulk.onFindSelected();
              }}
            >
              <SFIcon icon={sfEnvelope} className="w-4 h-4 mt-0.5 flex-none" />
              <span>
                <span className="block text-[12px] font-medium text-[var(--text-primary)]">Find email for selected</span>
                <span className="block text-[11px] text-[var(--text-muted)]">
                  {selected > 0 ? `${selected} founder${selected === 1 ? '' : 's'} ticked` : 'Tick founders first'}
                </span>
              </span>
            </button>
            <button
              type="button"
              role="menuitem"
              disabled={total === 0}
              className={item}
              onClick={() => {
                setOpen(false);
                bulk.onFindAll();
              }}
            >
              <SFIcon icon={sfEnvelope} className="w-4 h-4 mt-0.5 flex-none" />
              <span>
                <span className="block text-[12px] font-medium text-[var(--text-primary)]">Find email for all founders</span>
                <span className="block text-[11px] text-[var(--text-muted)]">
                  {total} people with a name in {bulk.companyCount} compan{bulk.companyCount === 1 ? 'y' : 'ies'}
                </span>
              </span>
            </button>
            <div className="my-1 h-px" style={{ backgroundColor: 'var(--border-subtle)' }} />
            <button
              type="button"
              role="menuitem"
              className={item}
              onClick={() => {
                setOpen(false);
                bulk.onDownload();
              }}
            >
              <SFIcon icon={sfArrowDownToLine} className="w-4 h-4 mt-0.5 flex-none" />
              <span>
                <span className="block text-[12px] font-medium text-[var(--text-primary)]">Download founders list</span>
                <span className="block text-[11px] text-[var(--text-muted)]">CSV of company, person and designation. Ticked founders, or all if none are ticked.</span>
              </span>
            </button>
          </div>,
          document.body
        )}
    </div>
  );
}
