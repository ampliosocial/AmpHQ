'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { SFIcon, sfFlame, sfTrash } from '@/components/icons';
import { deleteWarmListAction } from '@/actions/warm';
import type { WarmList } from '@/lib/warm/shared';

const GREEN = '#1d9e75';

/** Warm Leads: every named list, newest first, with how far its review has got. */
export default function WarmListsView({ lists: initial, note }: { lists: WarmList[]; note?: string }) {
  const [lists, setLists] = useState(() => initial.filter((l) => !l.pool));
  const [err, setErr] = useState('');

  const remove = async (l: WarmList) => {
    if (!window.confirm(`Delete "${l.name}"? Its ${l.leads} channels go back to Warm; ratings and notes in this list are deleted.`)) return;
    const r = await deleteWarmListAction(l.id);
    if (!r.success) return setErr(r.error);
    setLists((prev) => prev.filter((x) => x.id !== l.id));
  };

  const th = 'text-left font-medium text-[11.5px] text-[var(--text-muted)] px-3 py-2';
  const td = 'px-3 py-3 border-t border-[var(--border-subtle)] align-middle text-[13px]';
  return (
    <div className="w-full min-w-0 space-y-4">
      <div className="flex items-center gap-3">
        <span className="w-9 h-9 rounded-[10px] grid place-items-center" style={{ backgroundColor: 'rgba(234,88,12,0.12)', color: '#c2410c' }}>
          <SFIcon icon={sfFlame} className="w-[18px] h-[18px]" />
        </span>
        <div>
          <h1 className="text-[17px] font-bold text-[var(--text-primary)]">Warm Leads</h1>
          <p className="text-[12px] text-[var(--text-muted)]">Named lists from Warm. Open one to rate each channel Good, Bad or Skip, paste research, or run the Feelz Bot Review.</p>
        </div>
      </div>
      {note && (
        <div className="rounded-[12px] border px-4 py-3 text-[12.5px]" style={{ borderColor: 'rgba(180,83,9,0.3)', backgroundColor: 'rgba(239,159,39,0.08)', color: '#854f0b' }}>
          {note}
        </div>
      )}
      {err && <p className="text-[12.5px] text-[#b45309]">{err}</p>}
      <div className="rounded-[var(--radius-xl,16px)] border overflow-hidden" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
        {!lists.length ? (
          <div className="py-12 text-center text-[13px] text-[var(--text-muted)]">
            No lists yet. In{' '}
            <Link href="/radar/warm" prefetch={false} className="underline" style={{ color: GREEN }}>
              Warm
            </Link>
            , tick leads and press Move to Warm Leads.
          </div>
        ) : (
          <table className="w-full border-collapse">
            <thead style={{ backgroundColor: 'var(--bg-subtle)' }}>
              <tr>
                <th className={th}>List</th>
                <th className={th}>Channels</th>
                <th className={th}>Rated</th>
                <th className={th}>Tier A · B · C</th>
                <th className={th}>Made</th>
                <th className={th} aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {lists.map((l) => {
                const rated = l.good + l.bad + l.skip;
                return (
                  <tr key={l.id} className="hover:bg-[var(--bg-surface-hover)]">
                    <td className={td}>
                      <Link href={`/radar/leads/${l.id}`} prefetch={false} className="font-semibold text-[var(--text-primary)] hover:underline">
                        {l.name}
                      </Link>
                    </td>
                    <td className={`${td} tabular-nums`}>{l.leads.toLocaleString()}</td>
                    <td className={td}>
                      <div className="flex items-center gap-2">
                        <span className="w-24 h-1.5 rounded-full overflow-hidden flex" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                          <span style={{ width: `${l.leads ? (l.good / l.leads) * 100 : 0}%`, backgroundColor: GREEN }} />
                          <span style={{ width: `${l.leads ? (l.bad / l.leads) * 100 : 0}%`, backgroundColor: '#dc2626' }} />
                          <span style={{ width: `${l.leads ? (l.skip / l.leads) * 100 : 0}%`, backgroundColor: '#9ca3af' }} />
                        </span>
                        <span className="text-[12px] text-[var(--text-secondary)] tabular-nums">
                          {rated}/{l.leads} · <span style={{ color: GREEN }}>{l.good} Good</span>
                        </span>
                      </div>
                    </td>
                    <td className={`${td} text-[12.5px] text-[var(--text-secondary)] tabular-nums`}>
                      {l.a} · {l.b} · {l.c}
                    </td>
                    <td className={`${td} text-[12.5px] text-[var(--text-secondary)]`}>
                      {new Date(l.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </td>
                    <td className={`${td} text-right whitespace-nowrap`}>
                      <Link
                        href={`/radar/leads/${l.id}`}
                        prefetch={false}
                        className="inline-flex items-center h-7 px-3 rounded-[8px] text-[12px] font-semibold text-white mr-1.5 hover:brightness-95"
                        style={{ backgroundColor: GREEN }}
                      >
                        Open
                      </Link>
                      <button
                        type="button"
                        onClick={() => remove(l)}
                        aria-label={`Delete ${l.name}`}
                        title="Delete list (channels go back to Warm)"
                        className="inline-grid place-items-center w-7 h-7 rounded-[8px] text-[var(--text-muted)] hover:text-[#dc2626] hover:bg-[rgba(220,38,38,0.08)] cursor-pointer align-middle"
                      >
                        <SFIcon icon={sfTrash} className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
