'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { SFIcon, sfEnvelope, sfXmark, sfArrowClockwise } from '@/components/icons';
import { Guest } from '@/types/crm';
import { findEmailByNameAction, addPersonWithEmailAction, getOpporaBalanceAction } from '@/actions/opporaPeople';
import { hostPeople, type ChannelHost } from '@/lib/channelHost';
import { companyDomain } from '@/lib/oppora/shared';

/** Fired after a lookup so the sidebar's Oppora credit count updates (see OpporaCredits). */
const OPPORA_CREDITS_EVENT = 'amphq:oppora-credits';

interface Props {
  /** The company to search in. Leave out to let the user pick one from `companies`. */
  company?: Guest;
  /** The channel host found in the notes (green dot). Leave out for a plain name + domain search. */
  host?: ChannelHost;
  /** Companies the user can pick from (Find by Name button). */
  companies?: Guest[];
  onClose: () => void;
  /** A person was added to the People tab. */
  onAdded: (person: Guest) => void;
}

type Result =
  | { kind: 'added'; email: string; name: string }
  | { kind: 'risky'; email: string }
  | { kind: 'not_found' }
  | { kind: 'already_added'; email: string }
  | { kind: 'error'; message: string };

const inputClass = 'h-8 w-full rounded-[var(--radius-md)] border px-2.5 text-xs bg-[var(--bg-app)] text-[var(--text-primary)]';
/** Titles worth prefilling; generic ones ("Executive", "Host") are left for the user. */
const CLEAN_TITLE = /^(co-?founder|founder|owner|ceo|president|managing director|cmo|coo|cto|cro|cfo|chief .+ officer)$/i;

export default function FindEmailModal({ company: fixedCompany, host, companies = [], onClose, onAdded }: Props) {
  const people = useMemo(() => (host ? hostPeople(host.name) : []), [host]);
  const [pick, setPick] = useState(0);
  const [first, setFirst] = useState(people[0]?.first || '');
  const [last, setLast] = useState(people[0]?.last || '');
  const cleanTitle = (host?.title || '').replace(/\s*\(.*\)\s*/, '').trim();
  const [title, setTitle] = useState(CLEAN_TITLE.test(cleanTitle) ? cleanTitle : '');
  const [company, setCompany] = useState<Guest | null>(fixedCompany || (companies.length === 1 ? companies[0] : null));
  const [companyText, setCompanyText] = useState(company?.company || '');
  const [domain, setDomain] = useState(companyDomain(company?.website) || '');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [balance, setBalance] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    getOpporaBalanceAction().then((r) => {
      if (alive && r.success) setBalance(r.remaining);
    });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      alive = false;
      document.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const choose = (i: number) => {
    setPick(i);
    setFirst(people[i]?.first || '');
    setLast(people[i]?.last || '');
    setResult(null);
  };

  // Typing or picking a company name selects that company and fills in its website domain
  const chooseCompany = (text: string) => {
    setCompanyText(text);
    setResult(null);
    const match = companies.find((g) => (g.company || '').trim().toLowerCase() === text.trim().toLowerCase()) || null;
    setCompany(match);
    if (match) setDomain(companyDomain(match.website) || '');
  };

  const find = async () => {
    if (!company) return;
    setBusy(true);
    setResult(null);
    const res = await findEmailByNameAction({ companyId: company.id, firstName: first, lastName: last, title, domain });
    setBusy(false);
    if (!res.success) {
      setResult({ kind: 'error', message: res.error });
      return;
    }
    if (res.creditsRemaining !== null) {
      setBalance(res.creditsRemaining);
      window.dispatchEvent(new CustomEvent(OPPORA_CREDITS_EVENT, { detail: res.creditsRemaining }));
    }
    if (res.outcome === 'added' && res.person && res.email) {
      onAdded(res.person);
      setResult({ kind: 'added', email: res.email, name: res.person.name });
    } else if (res.outcome === 'risky' && res.email) setResult({ kind: 'risky', email: res.email });
    else if (res.outcome === 'already_added' && res.email) setResult({ kind: 'already_added', email: res.email });
    else setResult({ kind: 'not_found' });
  };

  const addRisky = async (email: string) => {
    if (!company) return;
    setBusy(true);
    const res = await addPersonWithEmailAction({ companyId: company.id, name: `${first} ${last}`.trim(), title, email });
    setBusy(false);
    if (res.success) {
      onAdded(res.person);
      setResult({ kind: 'added', email, name: res.person.name });
    } else setResult({ kind: 'error', message: res.error });
  };

  const done = result?.kind === 'added';

  return (
    <div className="amp-modal-scrim fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/50" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="find-email-title"
        onClick={(e) => e.stopPropagation()}
        className="amp-modal w-full max-w-md rounded-[var(--radius-xl)] border shadow-2xl overflow-hidden animate-morph-modal"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="px-5 py-3.5 border-b flex items-center justify-between gap-3" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-app)' }}>
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-[var(--radius-md)] flex items-center justify-center flex-none" style={{ backgroundColor: 'rgba(22, 163, 74, 0.12)', color: '#16a34a' }}>
              <SFIcon icon={sfEnvelope} className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 id="find-email-title" className="text-sm font-bold text-[var(--color-table-title)] truncate">
                {host ? `Find email · ${company?.company || ''}` : 'Find by name'}
              </h3>
              <p className="text-[11px] text-[var(--text-muted)]">
                {host
                  ? `${host.kind === 'founder' ? 'Founder-led' : 'C-level led'} channel${host.confidence === 'likely' ? ' (likely, not confirmed)' : ''}. Check the name before searching.`
                  : "Search Oppora for one person's work email by their name and the company's website."}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)] cursor-pointer">
            <SFIcon icon={sfXmark} className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          {people.length > 1 && (
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[var(--text-secondary)]">Which host</span>
              <select value={pick} onChange={(e) => choose(Number(e.target.value))} className={inputClass} style={{ borderColor: 'var(--border-subtle)' }} disabled={busy || done}>
                {people.map((p, i) => (
                  <option key={p.full} value={i}>
                    {p.full}
                  </option>
                ))}
              </select>
            </label>
          )}
          {host && people.length === 0 && (
            <p className="text-[11.5px] text-[var(--text-muted)]">The notes don&apos;t name the host. Type their name below.</p>
          )}
          {!fixedCompany && (
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[var(--text-secondary)]">Company</span>
              <input
                list="find-by-name-companies"
                value={companyText}
                onChange={(e) => chooseCompany(e.target.value)}
                placeholder="Start typing a company in this view"
                className={inputClass}
                style={{ borderColor: 'var(--border-subtle)' }}
                disabled={busy || done}
                autoFocus
              />
              <datalist id="find-by-name-companies">
                {companies.map((g) => (
                  <option key={g.id} value={g.company || ''} />
                ))}
              </datalist>
              {companyText.trim() && !company && (
                <span className="block text-[11px] text-[#b45309]">Pick a company from the list: the person is added to it.</span>
              )}
            </label>
          )}
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-xs font-semibold text-[var(--text-secondary)]">First name</span>
              <input value={first} onChange={(e) => setFirst(e.target.value)} className={inputClass} style={{ borderColor: 'var(--border-subtle)' }} disabled={busy || done} />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-semibold text-[var(--text-secondary)]">Last name</span>
              <input value={last} onChange={(e) => setLast(e.target.value)} placeholder="Recommended" className={inputClass} style={{ borderColor: 'var(--border-subtle)' }} disabled={busy || done} />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-semibold text-[var(--text-secondary)]">Title</span>
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Founder" className={inputClass} style={{ borderColor: 'var(--border-subtle)' }} disabled={busy || done} />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-semibold text-[var(--text-secondary)]">Company domain</span>
              <input value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="acme.com" className={inputClass} style={{ borderColor: 'var(--border-subtle)' }} disabled={busy || done} />
            </label>
          </div>
          {!last.trim() && first.trim() && !done && (
            <p className="text-[11px] text-[#b45309]">Without a last name, Oppora is much less likely to find the email.</p>
          )}
          <p className="text-[11px] text-[var(--text-muted)]">
            1 Oppora credit only if an email is found; nothing if not.{balance !== null ? ` ${balance.toLocaleString('en-US')} credits left.` : ''}
          </p>

          {result && (
            <div
              role={result.kind === 'error' ? 'alert' : 'status'}
              className="text-[11.5px] leading-relaxed px-3 py-2 rounded-[var(--radius-md)] border space-y-1.5"
              style={
                result.kind === 'added'
                  ? { backgroundColor: 'rgba(22, 163, 74, 0.08)', borderColor: 'rgba(22, 163, 74, 0.3)', color: '#15803d' }
                  : result.kind === 'error'
                    ? { backgroundColor: 'rgba(239, 68, 68, 0.08)', borderColor: 'rgba(239, 68, 68, 0.3)', color: '#dc2626' }
                    : { backgroundColor: 'var(--bg-app)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }
              }
            >
              {result.kind === 'added' && (
                <p>
                  Found <strong>{result.email}</strong> (valid). {result.name} was added to the People tab.
                </p>
              )}
              {result.kind === 'risky' && (
                <>
                  <p>
                    Oppora found <strong>{result.email}</strong> but marked it <strong>risky</strong> (the domain accepts any address, so it can&apos;t be
                    confirmed). It was not added.
                  </p>
                  <button type="button" onClick={() => addRisky(result.email)} disabled={busy} className="font-semibold underline underline-offset-2 cursor-pointer">
                    Add it anyway
                  </button>
                </>
              )}
              {result.kind === 'already_added' && <p>{result.email} is already in your CRM, so it wasn&apos;t added again.</p>}
              {result.kind === 'not_found' && <p>No email found for this name and domain. No credit was used. Check the spelling or the domain.</p>}
              {result.kind === 'error' && <p>{result.message}</p>}
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t flex items-center justify-end gap-2.5" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-app)' }}>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 h-8 text-xs font-semibold rounded-[var(--radius-md)] border text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] transition-[background-color,transform] duration-150 ease-out active:scale-[0.97] cursor-pointer"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            {done ? 'Done' : 'Cancel'}
          </button>
          {!done && (
            <button
              type="button"
              onClick={find}
              disabled={busy || !company || !first.trim() || !domain.trim()}
              className="inline-flex items-center gap-1.5 px-4 h-8 text-xs font-semibold rounded-[var(--radius-md)] shadow-sm transition-[opacity,transform] duration-150 ease-out hover:opacity-90 active:scale-[0.97] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              style={{ backgroundColor: 'var(--color-primary)', color: 'var(--color-button-text)' }}
            >
              {busy && <SFIcon icon={sfArrowClockwise} className="w-3 h-3 animate-spin" />}
              {busy ? 'Searching…' : 'Find email'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
