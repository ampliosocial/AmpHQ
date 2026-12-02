'use client';

import React from 'react';
import type { TeamMember } from '@/lib/warm/shared';

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('') || '?';

/** Small round initials, overlapping, like a list of who can open something. */
export function Avatars({ names, max = 4 }: { names: string[]; max?: number }) {
  const shown = names.slice(0, max);
  return (
    <span className="inline-flex items-center pl-1.5">
      {shown.map((n, i) => (
        <span
          key={`${n}-${i}`}
          title={n}
          className="-ml-1.5 w-6 h-6 rounded-full grid place-items-center text-[9.5px] font-semibold border-2"
          style={{ backgroundColor: '#eaf3fd', color: '#2467b8', borderColor: 'var(--bg-surface)' }}
        >
          {initials(n)}
        </span>
      ))}
      {names.length > max && <span className="ml-1 text-[11px] text-[var(--text-muted)]">+{names.length - max}</span>}
    </span>
  );
}

/** Who can open a set: Everyone (empty), or only the ticked people. */
export default function AccessPicker({ team, value, onChange }: { team: TeamMember[]; value: string[]; onChange: (ids: string[]) => void }) {
  const everyone = value.length === 0;
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
  return (
    <div className="space-y-1.5 text-[12.5px]">
      <label className="flex items-center gap-2 cursor-pointer">
        <input type="radio" checked={everyone} onChange={() => onChange([])} className="accent-[#2467b8]" />
        <span className="text-[var(--text-primary)]">Everyone on the team</span>
        <Avatars names={team.map((t) => t.name)} />
      </label>
      <label className="flex items-center gap-2 cursor-pointer">
        <input type="radio" checked={!everyone} onChange={() => !value.length && team[0] && onChange([team[0].id])} className="accent-[#2467b8]" />
        <span className="text-[var(--text-primary)]">Only these people</span>
      </label>
      {!everyone && (
        <div className="ml-6 grid grid-cols-2 gap-1">
          {team.map((t) => (
            <label key={t.id} className="flex items-center gap-2 cursor-pointer rounded-[6px] px-1.5 py-1 hover:bg-[var(--bg-surface-hover)]">
              <input type="checkbox" checked={value.includes(t.id)} onChange={() => toggle(t.id)} className="accent-[#2467b8]" />
              <span className="truncate">{t.name}</span>
            </label>
          ))}
        </div>
      )}
      <p className="text-[11px] text-[var(--text-muted)]">The person who makes the set can always open it and change this later.</p>
    </div>
  );
}
