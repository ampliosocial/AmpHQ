'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { SFIcon, sfArrowDownToLine, sfPaperplane, sfTrash } from '@/components/icons';
import { deleteOutboxSetAction, getOutboxSetFullAction } from '@/actions/outbox';
import { downloadXlsx, preloadXlsx } from '@/lib/export/xlsx';
import { OUTBOX_EXPORT_HEADINGS, OUTBOX_EXPORT_WIDTHS, outboxExportRows, type OutboxSet } from '@/lib/outbox/shared';

const BLUE = '#2563eb';
const day = (d: string) => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

/** Outbox: every set sent from Contacts, with how many people have their 5 emails written and approved. */
export default function OutboxSetsView({ sets: initial, ready }: { sets: OutboxSet[]; ready: boolean }) {
  const [sets, setSets] = useState(initial);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  useEffect(preloadXlsx, []);

  const exportSet = async (s: OutboxSet) => {
    setBusy(`export-${s.id}`);
    try {
      const r = await getOutboxSetFullAction(s.id);
      if (!r.success) return setErr(r.error);
      await downloadXlsx(`outbox-${s.name}`, 'Outbox', OUTBOX_EXPORT_HEADINGS, outboxExportRows(r.people), OUTBOX_EXPORT_WIDTHS);
    } catch {
      setErr('The export did not work. Try again.');
    } finally {
      setBusy('');
    }
  };

  const remove = async (s: OutboxSet) => {
    if (!window.confirm(`Delete the Outbox set "${s.name}"?\n\nIts ${s.people} people and every email written for them are deleted. Contacts is not changed. This cannot be undone.`)) return;
    setBusy(`delete-${s.id}`);
    const r = await deleteOutboxSetAction(s.id);
    setBusy('');
    if (!r.success) return setErr(r.error);
    setSets((prev) => prev.filter((x) => x.id !== s.id));
  };

  const th = 'px-3 py-2 font-medium';
  return (
    <div className="w-full min-w-0 space-y-4">
      <div className="flex items-center gap-2">
        <span className="w-9 h-9 rounded-[10px] grid place-items-center" style={{ backgroundColor: 'rgba(37,99,235,0.12)', color: BLUE }}>
          <SFIcon icon={sfPaperplane} className="w-[18px] h-[18px]" />
        </span>
        <h1 className="text-[17px] font-bold text-[var(--text-primary)]">Outbox</h1>
      </div>
      {!ready && (
        <div className="rounded-[12px] border px-4 py-3 text-[13px] text-[var(--text-secondary)]" style={{ borderColor: 'rgba(239,159,39,0.45)', backgroundColor: 'rgba(239,159,39,0.08)' }}>
          Outbox is not set up yet. Run <b>supabase/outbox.sql</b> once in Supabase (SQL Editor), then reload this page.
        </div>
      )}
      {err && <div className="text-[12.5px] text-[#b91c1c]">{err}</div>}
      <div className="rounded-[var(--radius-xl,16px)] border overflow-hidden" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
        {!sets.length ? (
          <div className="py-12 text-center text-[13px] text-[var(--text-muted)]">
            No Outbox sets yet. In Contacts, open a set and press Send to Outbox: everyone whose email was found comes here to get their 5 emails.
          </div>
        ) : (
          <table className="w-full border-collapse text-[13px]">
            <thead style={{ backgroundColor: 'var(--bg-subtle)' }}>
              <tr className="text-left text-[11.5px] text-[var(--text-muted)]">
                <th className={th}>Set</th>
                <th className={th}>People</th>
                <th className={th}>Written</th>
                <th className={th}>Approved</th>
                <th className={th}>Created</th>
                <th className={th}>Created by</th>
                <th className={th} />
              </tr>
            </thead>
            <tbody>
              {sets.map((s) => (
                <tr key={s.id} className="border-t hover:bg-[var(--bg-surface-hover)]" style={{ borderColor: 'var(--border-subtle)' }}>
                  <td className="px-3 py-3">
                    <Link href={`/radar/outbox/${s.id}`} prefetch={false} className="font-semibold text-[var(--text-primary)] hover:underline">
                      {s.name}
                    </Link>
                  </td>
                  <td className="px-3 py-3 tabular-nums">{s.people}</td>
                  <td className="px-3 py-3 tabular-nums" style={{ color: BLUE }}>
                    {s.written + s.approved}
                    <span className="text-[var(--text-muted)]"> / {s.people}</span>
                  </td>
                  <td className="px-3 py-3 tabular-nums" style={{ color: '#15803d' }}>
                    {s.approved}
                  </td>
                  <td className="px-3 py-3 text-[12.5px] text-[var(--text-secondary)]">{day(s.created_at)}</td>
                  <td className="px-3 py-3 text-[12.5px] text-[var(--text-secondary)]">{s.created_by_name || '—'}</td>
                  <td className="px-3 py-3 text-right whitespace-nowrap">
                    <span className="inline-flex items-center gap-1 align-middle">
                      <Link href={`/radar/outbox/${s.id}`} prefetch={false} className="inline-flex items-center h-7 px-3 rounded-[8px] text-[12px] font-semibold text-white mr-0.5" style={{ backgroundColor: BLUE }}>
                        Open
                      </Link>
                      <button
                        type="button"
                        disabled={busy === `export-${s.id}`}
                        onClick={() => exportSet(s)}
                        aria-label={`Export ${s.name}`}
                        title="Export every person and their 5 emails to Excel (for Oppora)"
                        className="grid place-items-center w-7 h-7 rounded-[8px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer disabled:opacity-40"
                      >
                        <SFIcon icon={sfArrowDownToLine} className="w-3.5 h-3.5" />
                      </button>
                      {s.can_manage && (
                        <button
                          type="button"
                          disabled={busy === `delete-${s.id}`}
                          onClick={() => remove(s)}
                          aria-label={`Delete ${s.name}`}
                          title="Delete this Outbox set"
                          className="grid place-items-center w-7 h-7 rounded-[8px] text-[var(--text-muted)] hover:text-[#dc2626] hover:bg-[rgba(220,38,38,0.08)] cursor-pointer disabled:opacity-40"
                        >
                          <SFIcon icon={sfTrash} className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
