'use client';

import React, { useEffect, useRef, useState } from 'react';
import { SFIcon, sfEnvelope, sfXmark, sfChevronDown, sfCheckmarkCircle } from '@/components/icons';
import { findEmailByNameAction, getOpporaBalanceAction } from '@/actions/opporaPeople';
import { designationOf, type FounderTarget } from '@/lib/founders';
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

const fmtDuration = (sec: number) => {
  const s = Math.max(0, Math.round(sec));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${String(s % 60).padStart(2, '0')}s`;
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;
};

type Phase = 'confirm' | 'running' | 'done';
type Outcome = 'found' | 'none' | 'risky' | 'already' | 'failed';
interface Stats {
  found: number;
  none: number;
  risky: number;
  already: number;
  failed: number;
  done: number;
}
interface LogRow {
  key: string;
  who: string;
  company: string;
  outcome: Outcome;
  detail: string;
}
const ZERO: Stats = { found: 0, none: 0, risky: 0, already: 0, failed: 0, done: 0 };
const GREEN = '#16a34a';
const OUTCOME_LABEL: Record<Outcome, string> = {
  found: 'Email found',
  none: 'No email',
  risky: 'Risky, not added',
  already: 'Already added',
  failed: 'Failed',
};
const OUTCOME_COLOR: Record<Outcome, string> = {
  found: GREEN,
  none: 'var(--text-muted)',
  risky: '#b45309',
  already: 'var(--text-muted)',
  failed: '#dc2626',
};

/**
 * Find email for many founders at once. A small confirmation first (people, who is left out, the most credits
 * it can use). Once started it becomes a side panel on the right, so the page stays usable and every search
 * is visible as it happens. Minimized, it shrinks to a green pill at the bottom right; tap it to reopen the panel.
 * Found emails are added to the People tab exactly as the single Find email did.
 */
export default function FindFoundersEmailsModal({ targets, scope, leftOut, onClose, onAdded }: Props) {
  const searchable = targets.filter((t) => t.domain);
  const noSite = targets.length - searchable.length;
  const companies = new Set(searchable.map((t) => t.companyKey)).size;

  const [phase, setPhase] = useState<Phase>('confirm');
  const [stats, setStats] = useState<Stats>(ZERO);
  const [log, setLog] = useState<LogRow[]>([]);
  const [current, setCurrent] = useState<{ who: string; company: string } | null>(null);
  const [balance, setBalance] = useState<number | null>(null);
  const [stopNote, setStopNote] = useState('');
  const [stopped, setStopped] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [paused, setPaused] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const stopRef = useRef(false);
  const pauseRef = useRef(false);
  const startedAt = useRef(0);
  const listRef = useRef<HTMLDivElement>(null);

  // The page layout reads this to make room for the panel (open) or keep clear of the corner pill (pill)
  const dock = phase === 'confirm' ? '' : minimized ? 'pill' : 'open';
  useEffect(() => {
    if (dock) document.body.dataset.findPanel = dock;
    else delete document.body.dataset.findPanel;
    return () => {
      delete document.body.dataset.findPanel;
    };
  }, [dock]);

  // Elapsed time (paused time is not counted)
  useEffect(() => {
    if (phase !== 'running') return;
    const id = setInterval(() => {
      if (!pauseRef.current) setElapsed((e) => e + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [phase]);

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
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (phase === 'confirm') onClose();
      else if (!minimized) setMinimized(true);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [phase, minimized, onClose]);

  // Keep the newest search in view
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [log.length, current]);

  const run = async () => {
    stopRef.current = false;
    setPhase('running');
    const s: Stats = { ...ZERO };

    let consecutiveFailures = 0;
    const push = (t: FounderTarget, outcome: Outcome, detail = '') =>
      setLog((l) => [...l, { key: t.key, who: t.person.name, company: t.company, outcome, detail }]);

    startedAt.current = Date.now();
    for (let i = 0; i < searchable.length; i++) {
      while (pauseRef.current && !stopRef.current) await new Promise((r) => setTimeout(r, 300));
      if (stopRef.current) {
        setStopped(true);
        break;
      }
      const t = searchable[i];
      setCurrent({ who: t.person.name, company: t.company });

      let res: Awaited<ReturnType<typeof findEmailByNameAction>>;
      try {
        res = await findEmailByNameAction({
          companyId: t.companyId,
          firstName: t.person.first,
          lastName: t.person.last,
          title: designationOf(t.person.title),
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
        push(t, 'failed', res.error);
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
          push(t, 'found', (res.person as { email?: string }).email || '');
        } else if (res.outcome === 'already_added') {
          s.already++;
          push(t, 'already');
        } else if (res.outcome === 'risky') {
          s.risky++;
          push(t, 'risky');
        } else {
          s.none++;
          push(t, 'none');
        }
      }
      s.done = i + 1;
      setStats({ ...s });
    }
    setCurrent(null);
    setPhase('done');
  };

  const total = searchable.length;
  const pct = (n: number) => (total ? `${(n / total) * 100}%` : '0%');
  const minutes = Math.max(1, Math.round((total * SECONDS_PER_PERSON) / 60));
  const finishedTitle = stopped || stopNote ? 'Stopped' : 'Done';

  const secondary = { borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' } as const;

  // ---------- 1. Confirmation (small window, nothing has run yet)
  if (phase === 'confirm') {
    return (
      <div className="amp-modal-scrim fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/50" onClick={onClose}>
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
                  Find emails for {total} founder{total === 1 ? '' : 's'}
                </h3>
                <p className="text-[11px] text-[var(--text-muted)] truncate">
                  From {companies} compan{companies === 1 ? 'y' : 'ies'} · {scope === 'selected' ? 'the founders you ticked' : 'every founder with a name'}
                </p>
              </div>
            </div>
            <button type="button" onClick={onClose} aria-label="Close" className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)] cursor-pointer">
              <SFIcon icon={sfXmark} className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 text-xs leading-relaxed text-[var(--text-secondary)]">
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
                  It searches one person at a time, about {minutes} minute{minutes === 1 ? '' : 's'}, in a side panel you can minimize. Keep this page open until it finishes; Stop works at any point.
                </p>
              </>
            )}
          </div>

          <div className="px-5 py-3.5 border-t flex items-center justify-end gap-2" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-app)' }}>
            <button type="button" onClick={onClose} className="px-3.5 py-1.5 rounded-[var(--radius-md)] border text-xs font-semibold cursor-pointer hover:bg-[var(--bg-surface-hover)]" style={secondary}>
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
          </div>
        </div>
      </div>
    );
  }

  const running = phase === 'running';

  // Time estimate: from the pace so far, or the default per-person time before there is any
  const perPerson = stats.done > 0 && elapsed > 0 ? elapsed / stats.done : SECONDS_PER_PERSON;
  const left = Math.max(0, total - stats.done);
  const timeLeft = fmtDuration(left * perPerson);
  const percent = total ? Math.floor((stats.done / total) * 100) : 0;
  const speed = stats.done > 0 && elapsed > 0 ? Math.round((stats.done / elapsed) * 60) : 0;
  const chipLabel = running ? (paused ? 'Paused' : 'Processing') : finishedTitle;

  // ---------- 2. Minimized: a green pill at the bottom right
  if (minimized) {
    return (
      <button
        type="button"
        onClick={() => setMinimized(false)}
        aria-label="Open the Find emails panel"
        title="Open the Find emails panel"
        className="fixed bottom-5 right-5 z-[99990] inline-flex items-center gap-2.5 h-11 pl-3.5 pr-4 rounded-full border shadow-lg text-[12px] font-semibold cursor-pointer transition-transform active:scale-[0.97] hover:brightness-95"
        style={{ borderColor: 'rgba(22, 163, 74, 0.45)', backgroundColor: 'color-mix(in srgb, #16a34a 14%, var(--bg-surface))', color: '#15803d' }}
      >
        {running && !paused ? (
          <span className="relative flex w-2.5 h-2.5">
            <span className="absolute inline-flex w-full h-full rounded-full opacity-60 animate-ping" style={{ backgroundColor: GREEN }} />
            <span className="relative inline-flex w-2.5 h-2.5 rounded-full" style={{ backgroundColor: GREEN }} />
          </span>
        ) : (
          <SFIcon icon={sfEnvelope} className="w-4 h-4" />
        )}
        <span className="tabular-nums">{running ? `${percent}%` : finishedTitle}</span>
        <span className="tabular-nums font-medium opacity-80">
          {running ? (paused ? 'paused' : `${timeLeft} left`) : `${stats.found} found`}
        </span>
      </button>
    );
  }

  // ---------- 3. Docked side panel: Run activity
  const card = 'rounded-[12px] px-3 py-2.5';
  const cardBg = { backgroundColor: 'var(--bg-subtle)' } as const;
  const kv = (label: string, value: string) => (
    <div className={card} style={cardBg}>
      <div className="text-[11px] text-[var(--text-muted)]">{label}</div>
      <div className="text-[15px] font-bold text-[var(--text-primary)] tabular-nums">{value}</div>
    </div>
  );
  const feed: Array<LogRow | 'current'> = [...(running && current ? (['current'] as const) : []), ...[...log].reverse()];

  return (
    <aside
      role="complementary"
      aria-label="Run activity"
      className="fixed top-3 right-3 bottom-3 z-[99990] w-[364px] max-w-[calc(100vw-1.5rem)] flex flex-col rounded-[var(--radius-xl)] border shadow-xl overflow-hidden animate-in slide-in-from-right duration-200"
      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
    >
      <div className="px-4 pt-4 pb-2 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {running && !paused ? (
            <span className="relative flex w-2.5 h-2.5 flex-none">
              <span className="absolute inline-flex w-full h-full rounded-full opacity-60 animate-ping" style={{ backgroundColor: GREEN }} />
              <span className="relative inline-flex w-2.5 h-2.5 rounded-full" style={{ backgroundColor: GREEN }} />
            </span>
          ) : (
            <SFIcon icon={sfEnvelope} className="w-4 h-4 text-[#16a34a] flex-none" />
          )}
          <h3 className="text-[13px] font-bold text-[var(--text-primary)] truncate">Run activity</h3>
          <span className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold flex-none" style={{ backgroundColor: 'rgba(22, 163, 74, 0.12)', color: '#15803d' }}>
            {chipLabel}
          </span>
        </div>
        <div className="flex items-center gap-1 flex-none">
          <button type="button" onClick={() => setMinimized(true)} aria-label="Minimize" title="Minimize to the corner" className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)] cursor-pointer">
            <SFIcon icon={sfChevronDown} className="w-4 h-4 -rotate-90" />
          </button>
          {!running && (
            <button type="button" onClick={onClose} aria-label="Close" className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)] cursor-pointer">
              <SFIcon icon={sfXmark} className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <div className="px-4 pb-3">
        <div className="flex items-baseline gap-2">
          <span className="text-[34px] leading-none font-bold tabular-nums" style={{ color: GREEN }}>
            {percent}%
          </span>
          <span className="text-[12px] text-[var(--text-muted)]">
            {stats.done} of {total} people
          </span>
        </div>
        <div className="flex h-1.5 rounded-full overflow-hidden mt-3" style={{ backgroundColor: 'var(--bg-subtle)' }}>
          <span style={{ width: pct(stats.found), backgroundColor: GREEN }} />
          <span style={{ width: pct(stats.none + stats.risky + stats.already), backgroundColor: '#b8742a' }} />
          <span style={{ width: pct(stats.failed), backgroundColor: '#dc2626' }} />
        </div>
        <div className="grid grid-cols-2 gap-2 mt-3">
          {kv('Time left', running ? timeLeft : '—')}
          {kv('Elapsed', fmtDuration(elapsed))}
          {kv('Speed', speed ? `${speed} people/min` : '—')}
          {kv('People left', String(left))}
        </div>

        <p className="mt-4 mb-2 text-[11px] font-semibold text-[var(--text-secondary)]">Found so far</p>
        <div className="grid grid-cols-2 gap-2">
          <div className={card} style={{ backgroundColor: 'rgba(22, 163, 74, 0.08)' }}>
            <div className="text-[11px] text-[#15803d]">Emails found</div>
            <div className="text-[15px] font-bold tabular-nums" style={{ color: GREEN }}>{stats.found}</div>
          </div>
          {kv('No email', String(stats.none))}
        </div>
        {(stats.risky > 0 || stats.already > 0 || stats.failed > 0) && (
          <div className="flex flex-wrap gap-1.5 mt-2 text-[11px]">
            {stats.risky > 0 && <span className="px-2 py-0.5 rounded-full" style={{ backgroundColor: 'rgba(180, 83, 9, 0.1)', color: '#b45309' }}>{stats.risky} risky, not added</span>}
            {stats.already > 0 && <span className="px-2 py-0.5 rounded-full" style={cardBg}>{stats.already} already added</span>}
            {stats.failed > 0 && <span className="px-2 py-0.5 rounded-full" style={{ backgroundColor: 'rgba(220, 38, 38, 0.1)', color: '#dc2626' }}>{stats.failed} failed</span>}
          </div>
        )}
        {balance !== null && (
          <p className="mt-2 text-[11px] text-[var(--text-muted)]">
            <b className="font-semibold text-[var(--text-primary)]">{balance.toLocaleString()}</b> Oppora credits left
          </p>
        )}
        {stopNote && <p className="mt-2 text-[11.5px] text-[#b45309]">{stopNote}</p>}
      </div>

      <p className="px-4 pb-1 text-[11px] font-semibold text-[var(--text-secondary)]">Live feed</p>
      <div ref={listRef} className="flex-1 min-h-0 overflow-y-auto px-2 pb-2">
        {feed.map((r, i) =>
          r === 'current' ? (
            <div key="current" className="flex items-start gap-2.5 px-2 py-1.5 rounded-[var(--radius-sm)]" style={{ backgroundColor: 'rgba(22, 163, 74, 0.07)' }}>
              <span className="relative mt-1.5 flex w-2 h-2 flex-none">
                <span className="absolute inline-flex w-full h-full rounded-full opacity-60 animate-ping" style={{ backgroundColor: GREEN }} />
                <span className="relative inline-flex w-2 h-2 rounded-full" style={{ backgroundColor: GREEN }} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[12px] font-medium text-[var(--text-primary)] truncate">{paused ? 'Paused' : 'Searching'} {current?.who}</div>
                <div className="text-[11px] text-[var(--text-muted)] truncate">{current?.company}</div>
              </div>
            </div>
          ) : (
            <div key={`${r.key}-${i}`} className="flex items-center gap-2.5 px-2 py-1.5 rounded-[var(--radius-sm)]" title={`${r.who} · ${r.company}${r.detail ? ` · ${r.detail}` : ''}`}>
              <span className="flex-none w-4 h-4 inline-flex items-center justify-center" style={{ color: OUTCOME_COLOR[r.outcome] }}>
                <SFIcon icon={r.outcome === 'failed' ? sfXmark : sfCheckmarkCircle} className="w-4 h-4" />
              </span>
              <span className="min-w-0 flex-1 truncate text-[12px] font-medium text-[var(--text-primary)]">
                {r.who}
                <span className="font-normal text-[var(--text-muted)]">{` · ${r.company}`}</span>
              </span>
              <span className="flex-none text-[11px] font-semibold" style={{ color: OUTCOME_COLOR[r.outcome] }}>
                {OUTCOME_LABEL[r.outcome]}
              </span>
            </div>
          )
        )}
        {feed.length === 0 && <p className="px-2 py-2 text-[11px] text-[var(--text-muted)]">Starting…</p>}
      </div>

      <div className="px-4 py-3 flex items-center gap-2">
        {running ? (
          <>
            <button
              type="button"
              onClick={() => {
                pauseRef.current = !pauseRef.current;
                setPaused(pauseRef.current);
              }}
              className="flex-1 px-3.5 py-2 rounded-[var(--radius-md)] border text-xs font-semibold cursor-pointer hover:bg-[var(--bg-surface-hover)]"
              style={secondary}
            >
              {paused ? 'Resume' : 'Pause'}
            </button>
            <button
              type="button"
              onClick={() => {
                stopRef.current = true;
                pauseRef.current = false;
                setPaused(false);
              }}
              className="flex-1 px-3.5 py-2 rounded-[var(--radius-md)] border text-xs font-semibold cursor-pointer hover:opacity-90"
              style={{ borderColor: 'rgba(220, 38, 38, 0.35)', backgroundColor: 'rgba(220, 38, 38, 0.06)', color: '#dc2626' }}
            >
              Stop
            </button>
          </>
        ) : (
          <button type="button" onClick={onClose} className="flex-1 px-3.5 py-2 rounded-[var(--radius-md)] text-xs font-semibold cursor-pointer hover:opacity-90" style={{ backgroundColor: 'var(--color-primary)', color: 'var(--color-button-text)' }}>
            Close
          </button>
        )}
      </div>
    </aside>
  );
}
