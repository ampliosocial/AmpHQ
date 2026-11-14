'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { SFIcon, sfEnvelope, sfXmark } from '@/components/icons';
import type { NotePerson } from '@/lib/peopleNotes';

interface Props {
  people: NotePerson[];
  /** The lead has notes at all (decides between "No one found" and a dash). */
  hasNotes: boolean;
  /** Shown in the View window's title. */
  companyName?: string;
  /** Called when a person's email button is pressed. Leave out to show names only. */
  onFindEmail?: (person: NotePerson) => void;
}

const GREEN = '#16a34a';
const BOX = 'flex items-center w-full min-h-[44px] rounded-[10px] border';

const label = (p: NotePerson) => `${p.named ? p.name : 'Name not shown'}${p.title ? ` – ${p.title}` : ''}`;

function EmailButton({ person, onFindEmail }: { person: NotePerson; onFindEmail: (p: NotePerson) => void }) {
  return (
    <button
      type="button"
      disabled={!person.named}
      onClick={() => onFindEmail(person)}
      className="flex-none w-[22px] h-[22px] inline-flex items-center justify-center rounded-[6px] border transition-colors cursor-pointer hover:bg-[rgba(22,163,74,0.14)] active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'rgba(22, 163, 74, 0.4)', color: GREEN }}
      title={person.named ? `Find email for ${person.name}` : 'No name is shown, so there is nothing to search with'}
      aria-label={person.named ? `Find email for ${person.name}` : 'No name to search with'}
    >
      <SFIcon icon={sfEnvelope} className="w-[13px] h-[13px]" />
    </button>
  );
}

/** Everyone the notes name, in full: long designations wrap instead of being cut off. */
function PeopleModal({
  people,
  companyName,
  onFindEmail,
  onClose,
}: {
  people: NotePerson[];
  companyName?: string;
  onFindEmail?: (p: NotePerson) => void;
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
        aria-label="People notes"
        onClick={(e) => e.stopPropagation()}
        className="amp-modal w-full max-w-md max-h-[calc(100vh-2rem)] flex flex-col rounded-[var(--radius-lg)] border shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="amp-modal-head flex items-center justify-between gap-3 px-4 py-3 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-[var(--text-primary)]">People notes</h2>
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
              <div className="flex-1 min-w-0">
                <div className="text-[13px] font-medium text-[var(--text-primary)]">
                  {p.named ? p.name : <span className="italic text-[var(--text-muted)] font-normal">Name not shown</span>}
                </div>
                {p.title && <div className="text-[12px] leading-snug text-[var(--text-secondary)] mt-0.5 break-words">{p.title}</div>}
              </div>
              {onFindEmail && (
                <EmailButton
                  person={p}
                  onFindEmail={(person) => {
                    onClose();
                    onFindEmail(person);
                  }}
                />
              )}
            </div>
          ))}
        </div>
      </div>
    </div>,
    document.body
  );
}

/**
 * People notes: each person the notes name, as "Name – Designation", in a light green box of fixed size,
 * with a Find email button beside every named person. Text that doesn't fit is cut with "…" and a View
 * button opens everyone in full; more than two people show two and View.
 */
export default function PeopleNotesCell({ people, hasNotes, companyName, onFindEmail }: Props) {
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
      <div className={`${BOX} px-3`} style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}>
        <span className="text-[12px] italic text-[var(--text-muted)]">{hasNotes ? 'No one found' : '—'}</span>
      </div>
    );
  }

  const needsView = people.length > 2 || clipped;

  return (
    <>
      <div
        className={`${BOX} gap-2 pl-3 pr-1.5 py-1`}
        style={{ backgroundColor: 'rgba(22, 163, 74, 0.07)', borderColor: 'rgba(22, 163, 74, 0.26)' }}
      >
        <div ref={linesRef} className="flex-1 w-0 min-w-0 flex flex-col gap-0.5">
          {people.slice(0, 2).map((p, i) => (
            <div key={`${p.name}-${p.title}-${i}`} className="flex items-center gap-1.5 h-[22px] min-w-0">
              <span data-pn className="flex-1 w-0 min-w-0 truncate text-[12px]" title={label(p)}>
                {p.named ? (
                  <span className="font-medium text-[var(--text-primary)]">{p.name}</span>
                ) : (
                  <span className="italic text-[var(--text-muted)]">Name not shown</span>
                )}
                {p.title && <span className="text-[var(--text-secondary)]">{` – ${p.title}`}</span>}
              </span>
              {onFindEmail && <EmailButton person={p} onFindEmail={onFindEmail} />}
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
      {open && <PeopleModal people={people} companyName={companyName} onFindEmail={onFindEmail} onClose={() => setOpen(false)} />}
    </>
  );
}
