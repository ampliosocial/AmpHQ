'use client';

import React, { useEffect, useState } from 'react';
import { SFIcon, sfFlame, sfXmark } from '@/components/icons';
import { addToWarmAction, getTeamAction, getWarmListsAction } from '@/actions/warm';
import AccessPicker from '@/components/warm/AccessPicker';
import type { TeamMember, WarmList } from '@/lib/warm/shared';

const BLUE = '#2467b8';

interface Props {
  ids: string[];
  onClose: () => void;
  onDone: (added: number, movedIds: string[], listId: string, listName: string) => void;
}

const defaultName = () => `Radar · ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} · US`;

/** Add to Warm: name a new set (and who can open it) or add to an existing set. */
export default function AddToWarmModal({ ids, onClose, onDone }: Props) {
  const [mode, setMode] = useState<'new' | 'existing'>('new');
  const [name, setName] = useState(defaultName);
  const [lists, setLists] = useState<WarmList[] | null>(null);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [access, setAccess] = useState<string[]>([]);
  const [listId, setListId] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(0);
  const [err, setErr] = useState('');

  useEffect(() => {
    let alive = true;
    Promise.all([getWarmListsAction(), getTeamAction()]).then(([l, t]) => {
      if (!alive) return;
      if (l.success) {
        setLists(l.lists);
        if (!l.ready) setErr(l.note || '');
      } else setErr(l.error);
      if (t.success) setTeam(t.team);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  const go = async () => {
    setErr('');
    if (mode === 'new' && !name.trim()) return setErr('Type a name for the set.');
    if (mode === 'existing' && !listId) return setErr('Choose a set.');
    setBusy(true);
    let target: { listId?: string; name?: string; allowedUserIds?: string[] } = mode === 'new' ? { name: name.trim(), allowedUserIds: access } : { listId };
    let added = 0;
    let finalId = listId;
    let finalName = mode === 'new' ? name.trim() : lists?.find((l) => l.id === listId)?.name || '';
    const moved: string[] = [];
    // 100 at a time; after the first piece the new set exists, so the rest go into it
    for (let i = 0; i < ids.length; i += 100) {
      const part = ids.slice(i, i + 100);
      const r = await addToWarmAction(part, target);
      if (!r.success) {
        setErr(r.error);
        setBusy(false);
        if (moved.length) onDone(added, moved, finalId, finalName);
        return;
      }
      added += r.added;
      moved.push(...part);
      finalId = r.listId;
      finalName = r.listName;
      target = { listId: r.listId };
      setDone(Math.min(ids.length, i + 100));
    }
    onDone(added, moved, finalId, finalName);
  };

  const field = 'w-full h-9 px-3 rounded-[8px] border text-[13px] bg-[var(--bg-surface)] text-[var(--text-primary)]';
  return (
    <div className="amp-modal-scrim fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/50" onClick={() => !busy && onClose()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-warm-title"
        onClick={(e) => e.stopPropagation()}
        className="amp-modal w-full max-w-md rounded-[var(--radius-xl)] border shadow-2xl overflow-hidden animate-morph-modal"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="px-5 py-3.5 border-b flex items-center justify-between" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-[8px] grid place-items-center" style={{ backgroundColor: 'rgba(36,103,184,0.1)', color: BLUE }}>
              <SFIcon icon={sfFlame} className="w-4 h-4" />
            </span>
            <div>
              <h3 id="add-warm-title" className="text-sm font-bold text-[var(--color-table-title)]">
                Add {ids.length.toLocaleString()} {ids.length === 1 ? 'channel' : 'channels'} to Warm
              </h3>
              <p className="text-[11px] text-[var(--text-muted)]">They open as a set for Good, Bad or Skip review</p>
            </div>
          </div>
          {!busy && (
            <button type="button" onClick={onClose} aria-label="Close" className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)] cursor-pointer">
              <SFIcon icon={sfXmark} className="w-4 h-4" />
            </button>
          )}
        </div>
        <div className="p-5 space-y-3 text-[12.5px] text-[var(--text-secondary)]">
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input type="radio" name="dest" checked={mode === 'new'} onChange={() => setMode('new')} className="mt-1 accent-[#2467b8]" />
            <span className="flex-1">
              <span className="block font-semibold text-[var(--text-primary)] mb-1">New set</span>
              <input value={name} onChange={(e) => setName(e.target.value)} onFocus={() => setMode('new')} maxLength={120} className={field} style={{ borderColor: 'var(--border-subtle)' }} aria-label="Set name" />
            </span>
          </label>
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input type="radio" name="dest" checked={mode === 'existing'} onChange={() => setMode('existing')} disabled={!lists?.length} className="mt-1 accent-[#2467b8]" />
            <span className="flex-1">
              <span className="block font-semibold text-[var(--text-primary)] mb-1">Add to a set</span>
              <select
                value={listId}
                onChange={(e) => {
                  setListId(e.target.value);
                  setMode('existing');
                }}
                disabled={!lists?.length}
                className={`${field} cursor-pointer disabled:opacity-50`}
                style={{ borderColor: 'var(--border-subtle)' }}
                aria-label="Existing set"
              >
                <option value="">{lists == null ? 'Loading…' : lists.length ? 'Choose a set' : 'No sets yet'}</option>
                {(lists || []).map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name} ({l.leads})
                  </option>
                ))}
              </select>
            </span>
          </label>
          {mode === 'new' && (
            <div className="pt-1">
              <span className="block text-[11px] font-semibold tracking-wide text-[var(--text-muted)] mb-1.5">ACCESS</span>
              <AccessPicker team={team} value={access} onChange={setAccess} />
            </div>
          )}
          {busy && (
            <p className="text-[11.5px] tabular-nums">
              Added {done.toLocaleString()} of {ids.length.toLocaleString()}…
            </p>
          )}
          {err && <p className="text-[12px] text-[#b45309]">{err}</p>}
        </div>
        <div className="px-5 py-3.5 border-t flex justify-end gap-2" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-subtle)' }}>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="px-3.5 py-1.5 rounded-[var(--radius-md)] border text-xs font-semibold cursor-pointer hover:bg-[var(--bg-surface-hover)] disabled:opacity-50"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
          >
            Cancel
          </button>
          <button type="button" onClick={go} disabled={busy} className="px-3.5 py-1.5 rounded-[var(--radius-md)] text-xs font-semibold text-white cursor-pointer hover:brightness-95 disabled:opacity-50" style={{ backgroundColor: BLUE }}>
            {busy ? 'Adding…' : 'Add to Warm'}
          </button>
        </div>
      </div>
    </div>
  );
}
