'use client';

import React, { useEffect, useState } from 'react';
import { SFIcon, sfXmark } from '@/components/icons';
import { getWarmListsAction, moveWarmLeadsAction } from '@/actions/warm';
import type { WarmList } from '@/lib/warm/shared';

const GREEN = '#1d9e75';

interface Props {
  ids: string[];
  onClose: () => void;
  onDone: (moved: number, listId: string, listName: string) => void;
}

const defaultName = () =>
  `Radar · ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} · US`;

/** Move the ticked Warm channels into a Warm Leads list: a new one with a name, or one that exists. */
export default function MoveToWarmLeadsModal({ ids, onClose, onDone }: Props) {
  const [mode, setMode] = useState<'new' | 'existing'>('new');
  const [name, setName] = useState(defaultName);
  const [lists, setLists] = useState<WarmList[] | null>(null);
  const [listId, setListId] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(0);
  const [err, setErr] = useState('');

  useEffect(() => {
    let alive = true;
    getWarmListsAction().then((r) => {
      if (!alive) return;
      if (r.success) {
        setLists(r.lists.filter((l) => !l.pool));
        if (!r.ready) setErr(r.note || '');
      } else setErr(r.error);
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
    if (mode === 'new' && !name.trim()) return setErr('Type a name for the list.');
    if (mode === 'existing' && !listId) return setErr('Choose a list.');
    setBusy(true);
    let target = mode === 'new' ? { name: name.trim() } : { listId };
    let moved = 0;
    let finalId = listId;
    let finalName = mode === 'new' ? name.trim() : lists?.find((l) => l.id === listId)?.name || '';
    // 100 at a time; after the first piece the new list exists, so the rest go into it
    for (let i = 0; i < ids.length; i += 100) {
      const r = await moveWarmLeadsAction(ids.slice(i, i + 100), target);
      if (!r.success) {
        setErr(r.error);
        setBusy(false);
        if (moved) onDone(moved, finalId, finalName);
        return;
      }
      moved += r.moved;
      finalId = r.listId;
      finalName = r.listName;
      target = { listId: r.listId };
      setDone(Math.min(ids.length, i + 100));
    }
    onDone(moved, finalId, finalName);
  };

  const field = 'w-full h-9 px-3 rounded-[8px] border text-[13px] bg-[var(--bg-surface)] text-[var(--text-primary)]';
  return (
    <div className="amp-modal-scrim fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/50" onClick={() => !busy && onClose()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="move-warm-title"
        onClick={(e) => e.stopPropagation()}
        className="amp-modal w-full max-w-md rounded-[var(--radius-xl)] border shadow-2xl overflow-hidden animate-morph-modal"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="px-5 py-3.5 border-b flex items-center justify-between" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-app)' }}>
          <div>
            <h3 id="move-warm-title" className="text-sm font-bold text-[var(--color-table-title)]">
              Move {ids.length.toLocaleString()} to Warm Leads
            </h3>
            <p className="text-[11px] text-[var(--text-muted)]">They leave Warm with their notes, Prime POC and rating</p>
          </div>
          {!busy && (
            <button type="button" onClick={onClose} aria-label="Close" className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)] cursor-pointer">
              <SFIcon icon={sfXmark} className="w-4 h-4" />
            </button>
          )}
        </div>
        <div className="p-5 space-y-3 text-[12.5px] text-[var(--text-secondary)]">
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input type="radio" name="dest" checked={mode === 'new'} onChange={() => setMode('new')} className="mt-1 accent-[#1d9e75]" />
            <span className="flex-1">
              <span className="block font-semibold text-[var(--text-primary)] mb-1">New list</span>
              <input value={name} onChange={(e) => setName(e.target.value)} onFocus={() => setMode('new')} maxLength={120} className={field} style={{ borderColor: 'var(--border-subtle)' }} aria-label="List name" />
            </span>
          </label>
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input type="radio" name="dest" checked={mode === 'existing'} onChange={() => setMode('existing')} disabled={!lists?.length} className="mt-1 accent-[#1d9e75]" />
            <span className="flex-1">
              <span className="block font-semibold text-[var(--text-primary)] mb-1">Add to a list</span>
              <select
                value={listId}
                onChange={(e) => {
                  setListId(e.target.value);
                  setMode('existing');
                }}
                disabled={!lists?.length}
                className={`${field} cursor-pointer disabled:opacity-50`}
                style={{ borderColor: 'var(--border-subtle)' }}
                aria-label="Existing list"
              >
                <option value="">{lists == null ? 'Loading…' : lists.length ? 'Choose a list' : 'No lists yet'}</option>
                {(lists || []).map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name} ({l.leads})
                  </option>
                ))}
              </select>
            </span>
          </label>
          {busy && (
            <p className="text-[11.5px] tabular-nums">
              Moved {done.toLocaleString()} of {ids.length.toLocaleString()}…
            </p>
          )}
          {err && <p className="text-[12px] text-[#b45309]">{err}</p>}
        </div>
        <div className="px-5 py-3.5 border-t flex justify-end gap-2" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-app)' }}>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="px-3.5 py-1.5 rounded-[var(--radius-md)] border text-xs font-semibold cursor-pointer hover:bg-[var(--bg-surface-hover)] disabled:opacity-50"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={go}
            disabled={busy}
            className="px-3.5 py-1.5 rounded-[var(--radius-md)] text-xs font-semibold text-white cursor-pointer hover:brightness-95 disabled:opacity-50"
            style={{ backgroundColor: GREEN }}
          >
            {busy ? 'Moving…' : 'Move to Warm Leads'}
          </button>
        </div>
      </div>
    </div>
  );
}
