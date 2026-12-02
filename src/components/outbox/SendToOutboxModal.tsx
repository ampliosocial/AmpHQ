'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { getOutboxReadyAction, sendToOutboxAction } from '@/actions/outbox';
import type { ContactCompany } from '@/lib/contacts/group';

const BLUE = '#2563eb';

/**
 * Send to Outbox: shows who goes (people with an email), who is left out (no email yet, or already in
 * Outbox), asks for the Outbox set's name, then copies them over.
 */
export default function SendToOutboxModal({
  contactSetId,
  defaultName,
  companies,
  picked,
  allShown,
  onClose,
}: {
  contactSetId: string;
  defaultName: string;
  companies: ContactCompany[];
  /** True when the user ticked these companies (else: every company shown). */
  picked: boolean;
  /** True when the list is the whole set (no tick, filter or search): the server then reads every company. */
  allShown: boolean;
  onClose: () => void;
}) {
  const [name, setName] = useState(defaultName);
  const [inOutbox, setInOutbox] = useState<Set<string> | null>(null);
  const [ready, setReady] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState<{ setId: string; added: number; already: number } | null>(null);

  useEffect(() => {
    let live = true;
    getOutboxReadyAction(contactSetId).then((r) => {
      if (!live) return;
      if (!r.success) return setErr(r.error);
      setReady(r.ready);
      setInOutbox(new Set(r.inOutbox));
    });
    return () => {
      live = false;
    };
  }, [contactSetId]);

  const count = useMemo(() => {
    const withEmail = companies.flatMap((c) => c.people.filter((p) => p.email && p.guestId));
    const already = inOutbox ? withEmail.filter((p) => inOutbox.has(p.guestId!)).length : 0;
    return {
      people: withEmail.length - already,
      already,
      risky: withEmail.filter((p) => p.status === 'risky' && !inOutbox?.has(p.guestId!)).length,
      companies: new Set(companies.filter((c) => c.people.some((p) => p.email && p.guestId && !inOutbox?.has(p.guestId))).map((c) => c.guest.id)).size,
      noEmail: companies.filter((c) => !c.people.some((p) => p.email)).length,
    };
  }, [companies, inOutbox]);

  const send = async () => {
    setBusy(true);
    setErr('');
    const r = await sendToOutboxAction(contactSetId, name, allShown && companies.length > 500 ? undefined : companies.map((c) => c.guest.id));
    setBusy(false);
    if (!r.success) return setErr(r.error);
    setDone({ setId: r.setId, added: r.added, already: r.already });
  };

  const row = (label: string, value: number, color?: string) => (
    <div className="flex items-center justify-between py-1.5 text-[13px]">
      <span className="text-[var(--text-secondary)]">{label}</span>
      <span className="tabular-nums font-semibold" style={{ color: color || 'var(--text-primary)' }}>
        {value}
      </span>
    </div>
  );

  return (
    <div className="fixed inset-0 z-[99980] grid place-items-center bg-black/40 p-4" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div role="dialog" aria-label="Send to Outbox" className="w-full max-w-md rounded-[16px] border shadow-xl p-5 space-y-4" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
        <div>
          <h2 className="text-[15px] font-bold text-[var(--text-primary)]">Send to Outbox</h2>
          <p className="text-[12.5px] text-[var(--text-muted)] mt-0.5">
            {picked ? `The ${companies.length} ticked ${companies.length === 1 ? 'company' : 'companies'}` : `The ${companies.length} ${companies.length === 1 ? 'company' : 'companies'} shown`}. Everyone with an email goes to
            Outbox, where Claude writes their 5 emails.
          </p>
        </div>
        {done ? (
          <>
            <div className="rounded-[12px] border px-4 py-3 text-[13px] text-[var(--text-secondary)]" style={{ borderColor: 'rgba(21,128,61,0.35)', backgroundColor: 'rgba(21,128,61,0.06)' }}>
              {done.added} {done.added === 1 ? 'person' : 'people'} sent to Outbox{done.already ? `, ${done.already} already there` : ''}.
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={onClose} className="h-9 px-3.5 rounded-[10px] border text-[13px] cursor-pointer text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]" style={{ borderColor: 'var(--border-subtle)' }}>
                Close
              </button>
              <Link href={`/radar/outbox/${done.setId}`} prefetch={false} className="inline-flex items-center h-9 px-3.5 rounded-[10px] text-[13px] font-semibold text-white" style={{ backgroundColor: BLUE }}>
                Open in Outbox
              </Link>
            </div>
          </>
        ) : (
          <>
            {!ready ? (
              <div className="rounded-[12px] border px-4 py-3 text-[13px] text-[var(--text-secondary)]" style={{ borderColor: 'rgba(239,159,39,0.45)', backgroundColor: 'rgba(239,159,39,0.08)' }}>
                Outbox is not set up yet. Run <b>supabase/outbox.sql</b> once in Supabase (SQL Editor), then try again.
              </div>
            ) : (
              <div className="rounded-[12px] border px-4 py-2" style={{ borderColor: 'var(--border-subtle)' }}>
                {row('People going to Outbox', inOutbox ? count.people : 0, BLUE)}
                {row('From companies', inOutbox ? count.companies : 0)}
                {count.risky > 0 && row('of them with a Risky email (marked in the export)', count.risky, '#b45309')}
                {row('Already in Outbox (skipped)', count.already)}
                {row('Companies with no email yet (skipped)', count.noEmail)}
              </div>
            )}
            <label className="block">
              <span className="text-[12px] text-[var(--text-muted)]">Outbox set name (an existing name adds to that set)</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={120}
                className="mt-1 w-full h-9 px-3 rounded-[10px] border text-[13px] bg-transparent text-[var(--text-primary)] outline-none focus:border-[var(--accent,#2563eb)]"
                style={{ borderColor: 'var(--border-subtle)' }}
              />
            </label>
            {err && <div className="text-[12.5px] text-[#b91c1c]">{err}</div>}
            <div className="flex justify-end gap-2">
              <button type="button" disabled={busy} onClick={onClose} className="h-9 px-3.5 rounded-[10px] border text-[13px] cursor-pointer text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] disabled:opacity-50" style={{ borderColor: 'var(--border-subtle)' }}>
                Cancel
              </button>
              <button
                type="button"
                disabled={busy || !ready || !inOutbox || !count.people || !name.trim()}
                onClick={send}
                className="h-9 px-3.5 rounded-[10px] text-[13px] font-semibold text-white cursor-pointer hover:brightness-95 disabled:opacity-50 disabled:cursor-default"
                style={{ backgroundColor: BLUE }}
              >
                {busy ? 'Sending…' : `Continue${inOutbox && count.people ? ` (${count.people})` : ''}`}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
