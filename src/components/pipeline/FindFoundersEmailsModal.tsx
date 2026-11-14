'use client';

import React, { useEffect, useRef, useState } from 'react';
import { SFIcon, sfEnvelope, sfXmark } from '@/components/icons';
import { findEmailByNameAction, getOpporaBalanceAction } from '@/actions/opporaPeople';
import { searchTitle, type FounderTarget } from '@/lib/founders';
import type { Guest } from '@/types/crm';

/** Fired after a lookup so the sidebar's Oppora credit count updates (see OpporaCredits). */
const OPPORA_CREDITS_EVENT = 'amphq:oppora-credits';
/** Rough time per person, for the estimate in the confirmation. */
const SECONDS_PER_PERSON = 4;

interface Props {
  /** The people to search: named, and not yet in the People tab. */
  targets: FounderTarget[];
  scope: 'selected' | 'all';
  /** For the confirmation text: people in the view who are left out of the search. */
  leftOut: { noName: number; added: number };
  onClose: () => void;
  /** A person was added to the People tab with their email. */
  onAdded: (person: Guest) => void;
}

type Phase = 'confirm' | 'running' | 'done';
interface Stats {
  found: number;
  none: number;
  risky: number;
  already: number;
  failed: number;
  done: number;
}
const ZERO: Stats = { found: 0, none: 0, risky: 0, already: 0, failed: 0, done: 0 };
const GREEN = '#16a34a';

/**
 * Find email for many founders at once: a confirmation (people, who is left out, the most credits it can use),
 * then one search at a time with a live count and a Stop button, then a summary. Found emails are added
 * to the People tab exactly as the single Find email did.
 */
export default function FindFoundersEmailsModal({ targets, scope, leftOut, onClose, onAdded }: Props) {
  const searchable = targets.filter((t) => t.domain);
  const noSite = targets.length - searchable.length;
  const companies = new Set(searchable.map((t) => t.companyKey)).size;

  const [phase, setPhase] = useState<Phase>('confirm');
  const [stats, setStats] = useState<Stats>(ZERO);
  const [current, setCurrent] = useState('');
  const [balance, setBalance] = useState<number | null>(null);
  const [stopNote, setStopNote] = useState('');
  const [stopped, setStopped] = useState(false);
  const stopRef = useRef(false);

  useEffect(() => {
    let alive = true;
    getOpporaBalanceAction().then((r) => {
      if (alive && r.success) setBalance(r.remaining);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && phase !== 'running' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [phase, onClose]);

  const run = async () => {
    stopRef.current = false;
    setPhase('running');
    const s: Stats = { ...ZERO };
    let consecutiveFailures = 0;

    for (let i = 0; i < searchable.length; i++) {
      if (stopRef.current) {
        setStopped(true);
        break;
      }
      const t = searchable[i];
      setCurrent(`${t.company} – ${t.person.name}`);

      let res: Awaited<ReturnType<typeof findEmailByNameAction>>;
      try {
        res = await findEmailByNameAction({
          companyId: t.companyId,
          firstName: t.person.first,
          lastName: t.person.last,
          title: searchTitle(t.person.title),
          domain: t.domain,
        });
      } catch {
        res = { success: false, error: 'Lost the connection to the server.' };
      }

      if (!res.success) {
        if (/credit/i.test(res.error)) {
          setStopNote(res.error);
          break;
        }
        s.failed++;
        consecutiveFailures++;
        if (consecutiveFailures >= 3) {
          setStopNote(`Stopped after 3 errors in a row: ${res.error}`);
          s.done = i + 1;
          setStats({ ...s });
          break;
        }
      } else {
        consecutiveFailures = 0;
        if (res.creditsRemaining !== null) {
          setBalance(res.creditsRemaining);
          window.dispatchEvent(new CustomEvent(OPPORA_CREDITS_EVENT, { detail: res.creditsRemaining }));
        }
        if (res.outcome === 'added' && res.person) {
          s.found++;
          onAdded(res.person);
        } else if (res.outcome === 'already_added') s.already++;
        else if (res.outcome === 'risky') s.risky++;
        else s.none++;
      }
      s.done = i + 1;
      setStats({ ...s });
    }
    setPhase('done');
  };

  const total = searchable.length;
  const pct = (n: number) => (total ? `${(n / total) * 100}%` : '0%');
  const minutes = Math.max(1, Math.round((total * SECONDS_PER_PERSON) / 60));
  const title =
    phase === 'confirm'
      ? `Find emails for ${total} founder${total === 1 ? '' : 's'}`
      : phase === 'running'
        ? 'Finding emails…'
        : stopped || stopNote
          ? 'Stopped'
          : 'Done';

  const stat = (n: number, text: string, color?: string) => (
    <span>
      <b className="font-semibold" style={color ? { color } : undefined}>
        {n}
      </b>{' '}
      {text}
    </span>
  );

  return (
    <div
      className="amp-modal-scrim fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/50"
      onClick={() => phase !== 'running' && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="find-founders-title"
        onClick={(e) => e.stopPropagation()}
        className="amp-modal w-full max-w-md rounded-[var(--radius-xl)] border shadow-2xl overflow-hidden animate-morph-modal"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="px-5 py-3.5 border-b flex items-center justify-between gap-3" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-app)' }}>
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-[var(--radius-md)] flex items-center justify-center flex-none" style={{ backgroundColor: 'rgba(22, 163, 74, 0.12)', color: GREEN }}>
              <SFIcon icon={sfEnvelope} className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 id="find-founders-title" className="text-sm font-bold text-[var(--color-table-title)] truncate">
                {title}
              </h3>
              <p className="text-[11px] text-[var(--text-muted)] truncate">
                {phase === 'running'
                  ? current
                  : phase === 'done'
                    ? `${stats.done} of ${total} searched`
                    : `From ${companies} compan${companies === 1 ? 'y' : 'ies'} · ${scope === 'selected' ? 'the founders you ticked' : 'every founder with a name'}`}
              </p>
            </div>
          </div>
          {phase !== 'running' && (
            <button type="button" onClick={onClose} aria-label="Close" className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)] cursor-pointer">
              <SFIcon icon={sfXmark} className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="p-5 text-xs leading-relaxed text-[var(--text-secondary)]">
          {phase === 'confirm' && (
            <>
              {total === 0 ? (
                <p>None of these founders can be searched yet: they have no website to search with.</p>
              ) : (
                <>
                  {(leftOut.noName > 0 || leftOut.added > 0 || noSite > 0) && (
                    <>
                      <p className="font-semibold text-[var(--text-primary)]">Left out</p>
                      <ul className="mt-1 mb-3 ml-4 list-disc space-y-0.5">
                        {leftOut.noName > 0 && <li>{leftOut.noName} with no name shown</li>}
                        {leftOut.added > 0 && <li>{leftOut.added} already in the People tab</li>}
                        {noSite > 0 && <li>{noSite} at companies with no website</li>}
                      </ul>
                    </>
                  )}
                  <p>
                    Uses up to <b className="font-semibold text-[var(--text-primary)]">{total} Oppora credit{total === 1 ? '' : 's'}</b>, charged only for emails found
                    {balance !== null && (
                      <>
                        . <b className="font-semibold text-[var(--text-primary)]">{balance.toLocaleString()}</b> credits left
                      </>
                    )}
                    .
                  </p>
                  <p className="mt-2 text-[11px] text-[var(--text-muted)]">
                    It searches one person at a time, about {minutes} minute{minutes === 1 ? '' : 's'}. Keep this page open until it finishes; Stop works at any point.
                  </p>
                </>
              )}
            </>
          )}

          {phase !== 'confirm' && (
            <>
              <div className="flex h-1.5 rounded-full overflow-hidden mb-3" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                <span style={{ width: pct(stats.found), backgroundColor: GREEN }} />
                <span style={{ width: pct(stats.none + stats.risky + stats.already), backgroundColor: '#b8742a' }} />
                <span style={{ width: pct(stats.failed), backgroundColor: '#dc2626' }} />
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px]">
                {stat(stats.found, 'found', GREEN)}
                {stat(stats.none, 'no email')}
                {stats.risky > 0 && stat(stats.risky, 'risky, not added')}
                {stats.already > 0 && stat(stats.already, 'already added')}
                {stats.failed > 0 && stat(stats.failed, 'failed', '#dc2626')}
                <span className="ml-auto tabular-nums">
                  {stats.done} of {total}
                </span>
              </div>
              {phase === 'done' && (
                <p className="mt-3">
                  <b className="font-semibold text-[var(--text-primary)]">{stats.found} found</b> and added to the People tab with their email. Nothing is charged for the ones with no email.
                  {balance !== null && (
                    <>
                      {' '}
                      <b className="font-semibold text-[var(--text-primary)]">{balance.toLocaleString()}</b> credits left.
                    </>
                  )}
                </p>
              )}
              {stopNote && <p className="mt-2 text-[#b45309]">{stopNote}</p>}
            </>
          )}
        </div>

        <div className="px-5 py-3.5 border-t flex items-center justify-end gap-2" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-app)' }}>
          {phase === 'confirm' && (
            <>
              <button type="button" onClick={onClose} className="px-3.5 py-1.5 rounded-[var(--radius-md)] border text-xs font-semibold cursor-pointer hover:bg-[var(--bg-surface-hover)]" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
                Cancel
              </button>
              <button
                type="button"
                disabled={total === 0}
                onClick={run}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[var(--radius-md)] text-xs font-semibold cursor-pointer hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
                style={{ backgroundColor: 'var(--color-primary)', color: 'var(--color-button-text)' }}
              >
                <SFIcon icon={sfEnvelope} className="w-3.5 h-3.5" />
                Find emails
              </button>
            </>
          )}
          {phase === 'running' && (
            <button
              type="button"
              onClick={() => {
                stopRef.current = true;
              }}
              className="px-3.5 py-1.5 rounded-[var(--radius-md)] border text-xs font-semibold cursor-pointer hover:bg-[var(--bg-surface-hover)]"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
            >
              Stop
            </button>
          )}
          {phase === 'done' && (
            <button type="button" onClick={onClose} className="px-3.5 py-1.5 rounded-[var(--radius-md)] text-xs font-semibold cursor-pointer hover:opacity-90" style={{ backgroundColor: 'var(--color-primary)', color: 'var(--color-button-text)' }}>
              Close
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
