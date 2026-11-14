'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { SFIcon, sfCheckmarkCircle, sfXmark } from '@/components/icons';
import type { NotePerson } from '@/lib/peopleNotes';

/** Ticking founders for the header's Find emails. Leave out to show names only. */
export interface PersonSelection {
  isChecked: (p: NotePerson) => boolean;
  /** The person is already in the People tab (shown as a check mark instead of a tick box). */
  isAdded: (p: NotePerson) => boolean;
  toggle: (p: NotePerson) => void;
}

interface Props {
  people: NotePerson[];
  /** The lead has notes at all (decides between "No one found" and a dash). */
  hasNotes: boolean;
  /** Shown in the View window's title. */
  companyName?: string;
  selection?: PersonSelection;
}

const BOX = 'flex items-center w-full min-h-[44px] rounded-[10px] border';
const label = (p: NotePerson) => `${p.named ? p.name : 'Name not shown'}${p.title ? ` – ${p.title}` : ''}`;

/** One fixed 16px slot at the left of every person: a tick box, a check mark (already added) or a disabled box (no name). */
function Tick({ person, selection }: { person: NotePerson; selection: PersonSelection }) {
  if (!person.named) {
    return (
      <span className="flex-none w-4 h-4 inline-flex items-center justify-center">
        <input type="checkbox" disabled aria-label="No name is shown" title="No name is shown, so there is nothing to search with" className="w-[15px] h-[15px] m-0 opacity-30 cursor-not-allowed" />
      </span>
    );
  }
  if (selection.isAdded(person)) {
    return (
      <span className="flex-none w-4 h-4 inline-flex items-center justify-center text-[#16a34a]" title="Email already in the People tab">
        <SFIcon icon={sfCheckmarkCircle} className="w-4 h-4" />
      </span>
    );
  }
  return (
    <span className="flex-none w-4 h-4 inline-flex items-center justify-center">
      <input
        type="checkbox"
        checked={selection.isChecked(person)}
        onChange={() => selection.toggle(person)}
        aria-label={`Select ${person.name}`}
        className="w-[15px] h-[15px] m-0 cursor-pointer accent-[#16a34a]"
      />
    </span>
  );
}

/** Everyone the notes name, in full: long designations wrap instead of being cut off. */
function PeopleModal({
  people,
  companyName,
  selection,
  onClose,
}: {
  people: NotePerson[];
  companyName?: string;
  selection?: PersonSelection;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return createPortal(
    <div className="amp-modal-scrim fixed inset-0 z-[99998] flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Prime POC"
        onClick={(e) => e.stopPropagation()}
        className="amp-modal w-full max-w-md max-h-[calc(100vh-2rem)] flex flex-col rounded-[var(--radius-lg)] border shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="amp-modal-head flex items-center justify-between gap-3 px-4 py-3 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-[var(--text-primary)]">Prime POC</h2>
            {companyName && <p className="text-[11px] text-[var(--text-muted)] truncate">{companyName}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-md hover:bg-[var(--bg-surface-hover)] cursor-pointer text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <SFIcon icon={sfXmark} className="w-4 h-4" />
          </button>
        </div>
        <div className="p-3 space-y-2 overflow-y-auto">
          {people.map((p, i) => (
            <div
              key={`${p.name}-${p.title}-${i}`}
              className="flex items-start gap-3 px-3 py-2.5 rounded-[10px] border"
              style={{ backgroundColor: 'rgba(22, 163, 74, 0.07)', borderColor: 'rgba(22, 163, 74, 0.26)' }}
            >
              {selection && (
                <span className="pt-0.5">
                  <Tick person={p} selection={selection} />
                </span>
              )}
              <div className="flex-1 min-w-0">
                <div className="text-[13px] font-medium text-[var(--text-primary)]">
                  {p.named ? p.name : <span className="italic text-[var(--text-muted)] font-normal">Name not shown</span>}
                </div>
                {p.title && <div className="text-[12px] leading-snug text-[var(--text-secondary)] mt-0.5 break-words">{p.title}</div>}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>,
    document.body
  );
}

/**
 * Prime POC: each person the notes name, as "Name – Designation", in a light green box of fixed size.
 * With `selection`, every person has a tick in one column at the left. Text that doesn't fit is cut with "…"
 * and a View button (always at the right edge) opens everyone in full; more than two people show two and View.
 */
export default function PeopleNotesCell({ people, hasNotes, companyName, selection }: Props) {
  const linesRef = useRef<HTMLDivElement>(null);
  const [clipped, setClipped] = useState(false);
  const [open, setOpen] = useState(false);

  // Is any shown line cut off? Re-checked whenever the box changes size.
  useEffect(() => {
    const el = linesRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const check = () =>
      setClipped(Array.from(el.querySelectorAll<HTMLElement>('[data-pn]')).some((n) => n.scrollWidth > n.clientWidth + 1));
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [people]);

  if (people.length === 0) {
    return (
      <div className={`${BOX} ${selection ? 'pl-[10px] gap-2' : 'px-3'}`} style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}>
        {selection && <span className="flex-none w-4 h-4" />}
        <span className="text-[12px] italic text-[var(--text-muted)]">{hasNotes ? 'No one found' : '—'}</span>
      </div>
    );
  }

  const needsView = people.length > 2 || clipped;

  return (
    <>
      <div
        className={`${BOX} gap-2 ${selection ? 'pl-[10px]' : 'pl-3'} pr-1.5 py-1`}
        style={{ backgroundColor: 'rgba(22, 163, 74, 0.07)', borderColor: 'rgba(22, 163, 74, 0.26)' }}
      >
        <div ref={linesRef} className="flex-1 w-0 min-w-0 flex flex-col gap-0.5">
          {people.slice(0, 2).map((p, i) => (
            <div key={`${p.name}-${p.title}-${i}`} className="flex items-center gap-2 h-[22px] min-w-0">
              {selection && <Tick person={p} selection={selection} />}
              <span data-pn className="flex-1 w-0 min-w-0 truncate text-[12px]" title={label(p)}>
                {p.named ? (
                  <span className="font-medium text-[var(--text-primary)]">{p.name}</span>
                ) : (
                  <span className="italic text-[var(--text-muted)]">Name not shown</span>
                )}
                {p.title && <span className="text-[var(--text-secondary)]">{` – ${p.title}`}</span>}
              </span>
            </div>
          ))}
        </div>
        {needsView && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="flex-none h-[22px] px-2.5 inline-flex items-center text-[11px] font-semibold rounded-[6px] cursor-pointer hover:opacity-90"
            style={{ backgroundColor: 'var(--color-primary)', color: 'var(--color-button-text)' }}
            title={people.length > 2 ? `Show all ${people.length} people` : 'Show in full'}
          >
            View
          </button>
        )}
      </div>
      {open && <PeopleModal people={people} companyName={companyName} selection={selection} onClose={() => setOpen(false)} />}
    </>
  );
}
