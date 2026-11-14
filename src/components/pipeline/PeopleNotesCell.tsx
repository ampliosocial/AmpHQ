'use client';

import React, { useState } from 'react';
import { SFIcon, sfEnvelope } from '@/components/icons';
import type { NotePerson } from '@/lib/peopleNotes';

interface Props {
  people: NotePerson[];
  /** The lead has notes at all (decides between "No one found" and a dash). */
  hasNotes: boolean;
  /** Called when the person's email button is pressed. Leave out to show names only. */
  onFindEmail?: (person: NotePerson) => void;
}

const GREEN = '#16a34a';

/**
 * People notes: each person the notes name, as "Name – Designation", in a light green box,
 * with a Find email button beside every named person. More than two people: two show, a "+N" chip opens the rest.
 */
export default function PeopleNotesCell({ people, hasNotes, onFindEmail }: Props) {
  const [showAll, setShowAll] = useState(false);

  if (people.length === 0) {
    return (
      <div
        className="flex items-center w-full min-h-[44px] px-3 rounded-[10px] border"
        style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
      >
        <span className="text-[12px] italic text-[var(--text-muted)]">{hasNotes ? 'No one found' : '—'}</span>
      </div>
    );
  }

  const extra = people.length - 2;
  const shown = showAll ? people : people.slice(0, 2);

  const line = (p: NotePerson, i: number) => {
    const label = `${p.named ? p.name : 'Name not shown'}${p.title ? ` – ${p.title}` : ''}`;
    const chip =
      i === 1 && extra > 0 && !showAll ? (
        <button
          type="button"
          onClick={() => setShowAll(true)}
          className="flex-none h-5 px-2 rounded-full border text-[11px] cursor-pointer hover:bg-[rgba(22,163,74,0.12)]"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'rgba(22, 163, 74, 0.3)', color: 'var(--text-secondary)' }}
          title={`Show ${extra} more`}
        >
          +{extra}
        </button>
      ) : null;
    return (
      <div key={`${p.name}-${p.title}-${i}`} className="flex items-center gap-1.5 h-[22px] min-w-0">
        <span className="flex-1 min-w-0 truncate text-[12px]" title={label}>
          {p.named ? (
            <span className="font-medium text-[var(--text-primary)]">{p.name}</span>
          ) : (
            <span className="italic text-[var(--text-muted)]">Name not shown</span>
          )}
          {p.title && <span className="text-[var(--text-secondary)]">{` – ${p.title}`}</span>}
        </span>
        {chip}
        {onFindEmail && (
          <button
            type="button"
            disabled={!p.named}
            onClick={() => onFindEmail(p)}
            className="flex-none w-[22px] h-[22px] inline-flex items-center justify-center rounded-[6px] border transition-colors cursor-pointer hover:bg-[rgba(22,163,74,0.14)] active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'rgba(22, 163, 74, 0.4)', color: GREEN }}
            title={p.named ? `Find email for ${p.name}` : 'No name is shown, so there is nothing to search with'}
            aria-label={p.named ? `Find email for ${p.name}` : 'No name to search with'}
          >
            <SFIcon icon={sfEnvelope} className="w-[13px] h-[13px]" />
          </button>
        )}
      </div>
    );
  };

  return (
    <div
      className="flex items-center w-full min-h-[44px] pl-3 pr-1.5 py-1 rounded-[10px] border"
      style={{ backgroundColor: 'rgba(22, 163, 74, 0.07)', borderColor: 'rgba(22, 163, 74, 0.26)' }}
    >
      <div className="flex-1 min-w-0 flex flex-col gap-0.5">
        {shown.map(line)}
        {showAll && extra > 0 && (
          <button
            type="button"
            onClick={() => setShowAll(false)}
            className="self-start h-5 px-2 rounded-full border text-[11px] cursor-pointer hover:bg-[rgba(22,163,74,0.12)]"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'rgba(22, 163, 74, 0.3)', color: 'var(--text-secondary)' }}
          >
            Show less
          </button>
        )}
      </div>
    </div>
  );
}
