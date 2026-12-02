'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { SFIcon, sfArrowDownToLine, sfFlame, sfLock, sfMagnifyingglass, sfTrash, sfXmark } from '@/components/icons';
import { downloadXlsx } from '@/lib/export/xlsx';
import { deleteWarmListAction, getTeamAction, getWarmListAction, setWarmAccessAction } from '@/actions/warm';
import AccessPicker, { Avatars } from '@/components/warm/AccessPicker';
import { WARM_EXPORT_HEADINGS, WARM_EXPORT_WIDTHS, warmExportRows, type TeamMember, type WarmList } from '@/lib/warm/shared';

const BLUE = '#2467b8';
const GREEN = '#1a7348';

/** Warm: every set, newest first. Click one to open its review page; Access sets who can open it. */
export default function WarmListsView({ lists: initial, note, accessReady }: { lists: WarmList[]; note?: string; accessReady: boolean }) {
  const router = useRouter();
  const [lists, setLists] = useState(initial);
  const [q, setQ] = useState('');
  const [err, setErr] = useState('');
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [access, setAccess] = useState<WarmList | null>(null);

  useEffect(() => {
    let alive = true;
    getTeamAction().then((r) => alive && r.success && setTeam(r.team));
    return () => {
      alive = false;
    };
  }, []);

  const remove = async (l: WarmList) => {
    if (!window.confirm(`Delete "${l.name}"? Its ${l.leads} channels go back to Needs review on YouTube Radar; ratings and notes in this set are deleted.`)) return;
    const r = await deleteWarmListAction(l.id);
    if (!r.success) return setErr(r.error);
    setLists((prev) => prev.filter((x) => x.id !== l.id));
  };

  const [exporting, setExporting] = useState('');
  const exportSet = async (l: WarmList) => {
    setExporting(l.id);
    try {
      const r = await getWarmListAction(l.id);
      if (!r.success) return setErr(r.error);
      await downloadXlsx(`warm-${l.name}`, 'Warm', WARM_EXPORT_HEADINGS, warmExportRows(r.leads), WARM_EXPORT_WIDTHS);
    } catch {
      setErr('The export did not work. Try again.');
    } finally {
      setExporting('');
    }
  };

  const shown = lists.filter((l) => !q.trim() || `${l.name} ${l.created_by_name}`.toLowerCase().includes(q.trim().toLowerCase()));
  const total = lists.reduce((s, l) => s + l.leads, 0);
  const th = 'text-left font-medium text-[11.5px] text-[var(--text-muted)] px-3 py-2';
  const td = 'px-3 py-3 border-t border-[var(--border-subtle)] align-middle text-[13px]';

  return (
    <div className="w-full min-w-0 space-y-4">
      <div className="flex items-center gap-3 flex-wrap">
        <span className="w-9 h-9 rounded-[10px] grid place-items-center" style={{ backgroundColor: 'rgba(36,103,184,0.1)', color: BLUE }}>
          <SFIcon icon={sfFlame} className="w-[18px] h-[18px]" />
        </span>
        <div>
          <h1 className="text-[17px] font-bold text-[var(--text-primary)]">Warm</h1>
          <p className="text-[12px] text-[var(--text-muted)]">
            {lists.length} {lists.length === 1 ? 'set' : 'sets'} · {total.toLocaleString()} channels. Add channels from YouTube Radar to make a set; open one to review it.
          </p>
        </div>
        <div className="grow" />
        <label className="relative">
          <SFIcon icon={sfMagnifyingglass} className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search sets"
            aria-label="Search sets"
            className="h-9 w-56 pl-8 pr-3 rounded-[10px] border text-[13px] bg-[var(--bg-surface)] text-[var(--text-primary)]"
            style={{ borderColor: 'var(--border-subtle)' }}
          />
        </label>
      </div>
      {note && (
        <div className="rounded-[12px] border px-4 py-3 text-[12.5px]" style={{ borderColor: 'rgba(180,83,9,0.3)', backgroundColor: 'rgba(239,159,39,0.08)', color: '#854f0b' }}>
          {note}
        </div>
      )}
      {err && <p className="text-[12.5px] text-[#b45309]">{err}</p>}
      <div className="rounded-[var(--radius-xl,16px)] border overflow-x-auto" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
        {!shown.length ? (
          <div className="py-12 text-center text-[13px] text-[var(--text-muted)]">
            {lists.length ? 'No set matches.' : (
              <>
                No sets yet. On{' '}
                <Link href="/radar" prefetch={false} className="underline" style={{ color: BLUE }}>
                  YouTube Radar
                </Link>
                , tick channels and press Add to Warm.
              </>
            )}
          </div>
        ) : (
          <table className="w-full min-w-[980px] border-collapse">
            <thead style={{ backgroundColor: 'var(--bg-subtle)' }}>
              <tr>
                <th className={th}>Set</th>
                <th className={th}>Channels</th>
                <th className={th}>Reviewed</th>
                <th className={th}>Tier A · B · C</th>
                <th className={th}>Created</th>
                <th className={th}>Created by</th>
                <th className={th}>Access</th>
                <th className={th} aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {shown.map((l) => {
                const rated = l.good + l.bad + l.skip;
                const names = l.allowed_user_ids.length ? [l.created_by_name, ...l.access_names].filter(Boolean) : team.map((t) => t.name);
                return (
                  <tr key={l.id} onClick={() => router.push(`/radar/leads/${l.id}`)} className="cursor-pointer hover:bg-[var(--bg-surface-hover)]">
                    <td className={td}>
                      <Link href={`/radar/leads/${l.id}`} prefetch={false} onClick={(e) => e.stopPropagation()} className="font-semibold text-[var(--text-primary)] hover:underline">
                        {l.name}
                      </Link>
                    </td>
                    <td className={`${td} tabular-nums`}>{l.leads.toLocaleString()}</td>
                    <td className={td}>
                      <div className="flex items-center gap-2">
                        <span className="w-20 h-1.5 rounded-full overflow-hidden flex" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                          <span style={{ width: `${l.leads ? (rated / l.leads) * 100 : 0}%`, backgroundColor: GREEN }} />
                        </span>
                        <span className="text-[12px] text-[var(--text-secondary)] tabular-nums whitespace-nowrap">
                          {rated}/{l.leads}
                          {l.good ? (
                            <>
                              {' · '}
                              <span style={{ color: GREEN }}>{l.good} Good</span>
                            </>
                          ) : null}
                        </span>
                      </div>
                    </td>
                    <td className={`${td} text-[12.5px] text-[var(--text-secondary)] tabular-nums`}>
                      {l.a} · {l.b} · {l.c}
                    </td>
                    <td className={`${td} text-[12.5px] text-[var(--text-secondary)] whitespace-nowrap`}>
                      {new Date(l.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </td>
                    <td className={`${td} whitespace-nowrap`}>{l.created_by_name || <span className="text-[var(--text-muted)]">—</span>}</td>
                    <td className={td} onClick={(e) => e.stopPropagation()}>
                      <span className="inline-flex items-center gap-2">
                        <span title={l.allowed_user_ids.length ? names.join(', ') : 'Everyone on the team'}>
                          <Avatars names={names} />
                        </span>
                        <button
                          type="button"
                          onClick={() => (l.can_manage ? setAccess(l) : setErr('Only the person who made this set can change who can open it.'))}
                          className="inline-flex items-center gap-1 h-7 px-2 rounded-[7px] border text-[11.5px] cursor-pointer hover:bg-[var(--bg-surface-hover)]"
                          style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
                          title={l.can_manage ? 'Choose who can open this set' : 'Only the person who made this set can change this'}
                        >
                          <SFIcon icon={sfLock} className="w-3 h-3" /> Access
                        </button>
                      </span>
                    </td>
                    <td className={`${td} text-right whitespace-nowrap`} onClick={(e) => e.stopPropagation()}>
                      <Link
                        href={`/radar/leads/${l.id}`}
                        prefetch={false}
                        className="inline-flex items-center h-7 px-3 rounded-[8px] text-[12px] font-semibold text-white mr-1.5 hover:brightness-95"
                        style={{ backgroundColor: BLUE }}
                      >
                        Open
                      </Link>
                      <button
                        type="button"
                        disabled={exporting === l.id}
                        onClick={() => exportSet(l)}
                        aria-label={`Export ${l.name}`}
                        title="Export this set to Excel"
                        className="inline-grid place-items-center w-7 h-7 rounded-[8px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer align-middle disabled:opacity-40"
                      >
                        <SFIcon icon={sfArrowDownToLine} className="w-3.5 h-3.5" />
                      </button>
                      {l.can_manage && (
                        <button
                          type="button"
                          onClick={() => remove(l)}
                          aria-label={`Delete ${l.name}`}
                          title="Delete set (channels go back to YouTube Radar)"
                          className="inline-grid place-items-center w-7 h-7 rounded-[8px] text-[var(--text-muted)] hover:text-[#dc2626] hover:bg-[rgba(220,38,38,0.08)] cursor-pointer align-middle"
                        >
                          <SFIcon icon={sfTrash} className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {access && (
        <AccessModal
          list={access}
          team={team}
          ready={accessReady}
          onClose={() => setAccess(null)}
          onSaved={(ids) => {
            const nameOf = new Map(team.map((t) => [t.id, t.name]));
            setLists((prev) => prev.map((x) => (x.id === access.id ? { ...x, allowed_user_ids: ids, access_names: ids.map((id) => nameOf.get(id) || 'Someone') } : x)));
            setAccess(null);
          }}
        />
      )}
    </div>
  );
}

function AccessModal({ list, team, ready, onClose, onSaved }: { list: WarmList; team: TeamMember[]; ready: boolean; onClose: () => void; onSaved: (ids: string[]) => void }) {
  const [value, setValue] = useState<string[]>(list.allowed_user_ids);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(ready ? '' : 'Run supabase/warm_access.sql in Supabase (SQL Editor) to switch on access for Warm sets.');
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  const save = async () => {
    setBusy(true);
    const r = await setWarmAccessAction(list.id, value);
    setBusy(false);
    if (!r.success) return setErr(r.error);
    onSaved(value);
  };
  return (
    <div className="amp-modal-scrim fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/50" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={`Access for ${list.name}`} onClick={(e) => e.stopPropagation()} className="amp-modal w-full max-w-md rounded-[var(--radius-xl)] border shadow-2xl overflow-hidden animate-morph-modal" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
        <div className="px-5 py-3.5 border-b flex items-center justify-between" style={{ borderColor: 'var(--border-subtle)' }}>
          <div>
            <h3 className="text-sm font-bold text-[var(--color-table-title)]">Who can open this set</h3>
            <p className="text-[11px] text-[var(--text-muted)] truncate">{list.name}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)] cursor-pointer">
            <SFIcon icon={sfXmark} className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 space-y-3">
          <AccessPicker team={team.filter((t) => t.id !== list.created_by)} value={value.filter((id) => id !== list.created_by)} onChange={setValue} />
          {err && <p className="text-[12px] text-[#b45309]">{err}</p>}
        </div>
        <div className="px-5 py-3.5 border-t flex justify-end gap-2" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-subtle)' }}>
          <button type="button" onClick={onClose} className="px-3.5 py-1.5 rounded-[var(--radius-md)] border text-xs font-semibold cursor-pointer" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
            Cancel
          </button>
          <button type="button" disabled={busy} onClick={save} className="px-3.5 py-1.5 rounded-[var(--radius-md)] text-xs font-semibold text-white cursor-pointer disabled:opacity-50" style={{ backgroundColor: BLUE }}>
            {busy ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  );
}
