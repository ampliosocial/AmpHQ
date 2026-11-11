'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { SFIcon, sfArrowClockwise, sfBinoculars } from '@/components/icons';
import {
  getDiscoveryOverviewAction,
  startDiscoveryRunAction,
  discoveryStepAction,
  stopDiscoveryRunAction,
  type DiscoveryRun,
} from '@/actions/prospectDiscovery';

type Overview = Extract<Awaited<ReturnType<typeof getDiscoveryOverviewAction>>, { success: true }>;

const fmt = (n: number) => n.toLocaleString('en-US');
const when = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export default function DiscoveryTab({ onOpenProspects }: { onOpenProspects: () => void }) {
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [setupNeeded, setSetupNeeded] = useState(false);
  const [target, setTarget] = useState(20);
  const [run, setRun] = useState<DiscoveryRun | null>(null);
  const [running, setRunning] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const stopRef = useRef(false);
  const mountedRef = useRef(true);

  const load = useCallback(async () => {
    const res = await getDiscoveryOverviewAction();
    if (!mountedRef.current) return;
    if (res.success) {
      setData(res);
      setError(null);
      if (res.activeRun) setRun(res.activeRun);
    } else {
      setSetupNeeded(Boolean(res.setupNeeded));
      setError(res.error);
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    stopRef.current = false;
    const t = setTimeout(load, 0);
    return () => {
      mountedRef.current = false;
      stopRef.current = true;
      clearTimeout(t);
    };
  }, [load]);

  /** Advance a run step by step until it finishes, is stopped, or the tab is left. */
  const drive = async (current: DiscoveryRun) => {
    setRunning(true);
    stopRef.current = false;
    let r = current;
    while (!stopRef.current) {
      const res = await discoveryStepAction(r.id);
      if (!mountedRef.current) return;
      if (!res.success) {
        setNotice({ tone: 'error', text: res.error });
        break;
      }
      r = res.run;
      setRun(r);
      if (res.done) {
        setNotice({ tone: r.status === 'completed' ? 'success' : 'error', text: r.message || 'Run finished.' });
        break;
      }
    }
    setRunning(false);
    await load();
  };

  const start = async () => {
    setNotice(null);
    const res = await startDiscoveryRunAction(target);
    if (!res.success) {
      setNotice({ tone: 'error', text: res.error });
      return;
    }
    setRun(res.run);
    await drive(res.run);
  };

  const stop = async () => {
    stopRef.current = true;
    if (run) await stopDiscoveryRunAction(run.id);
    await load();
  };

  if (setupNeeded) {
    return (
      <div className="ui-card p-6 space-y-2" role="alert">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">One more database step</h2>
        <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
          Run <code className="px-1 rounded bg-[var(--bg-subtle)]">supabase/yt_prospect_engine_phase2.sql</code> in Supabase → SQL
          Editor, then reload this page.
        </p>
      </div>
    );
  }
  if (!data) {
    return <div className="ui-card p-8 text-center text-xs text-[var(--text-muted)]">{error || 'Loading…'}</div>;
  }

  const s = data.stats;
  const tiles: { label: string; value: number; tone?: 'primary' | 'danger' }[] = [
    { label: 'Channels discovered', value: s.channelsDiscovered },
    { label: 'Prospects processed', value: s.processed },
    { label: 'Qualified', value: s.qualified, tone: 'primary' },
    { label: 'High priority', value: s.high, tone: 'primary' },
    { label: 'Needs review', value: s.needsReview },
    { label: 'Rejected', value: s.rejected },
    { label: 'Already in CRM', value: s.alreadyInCrm },
    { label: 'New today', value: s.today },
  ];
  const activeRun = run && run.status === 'running' ? run : null;
  const canResume = Boolean(activeRun) && !running;
  const pct = activeRun ? Math.min(100, Math.round((activeRun.processed / Math.max(1, activeRun.target)) * 100)) : 0;

  return (
    <div className="space-y-4">
      {/* Live numbers */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-2">
        {tiles.map((t) => (
          <div key={t.label} className="ui-card px-3 py-2.5">
            <div className="text-[10.5px] font-semibold text-[var(--text-muted)] truncate">{t.label}</div>
            <div className="text-lg font-bold tabular-nums" style={{ color: t.tone === 'primary' ? 'var(--color-primary)' : 'var(--text-primary)' }}>
              {fmt(t.value)}
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-4">
        {/* Run */}
        <div className="ui-card p-4 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">Run discovery</h2>
              <p className="text-[11.5px] text-[var(--text-muted)]">
                Searches YouTube for channels like your {fmt(data.seedChannels)} seed channels, skips anything already found or in
                your CRM, and scores the rest.
              </p>
            </div>
            <div className="flex items-end gap-2">
              <label className="text-[11px] font-semibold text-[var(--text-secondary)]">
                New channels to check
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={target}
                  onChange={(e) => setTarget(Math.min(100, Math.max(1, Number(e.target.value) || 1)))}
                  disabled={running || Boolean(activeRun)}
                  className="mt-1 h-8 w-24 block rounded-[var(--radius-md)] border px-2.5 text-xs bg-[var(--bg-app)] text-[var(--text-primary)] tabular-nums"
                  style={{ borderColor: 'var(--border-subtle)' }}
                />
              </label>
              {running ? (
                <button type="button" onClick={stop} className="huly-btn size-sm flex items-center gap-1.5 px-3 cursor-pointer">
                  Stop
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => (canResume && activeRun ? drive(activeRun) : start())}
                  disabled={!canResume && data.searchesLeft <= 0}
                  className="huly-btn size-sm amp-tone tone-sky flex items-center gap-1.5 px-3 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <SFIcon icon={sfBinoculars} className="w-3.5 h-3.5" />
                  <span>{canResume ? 'Resume run' : 'Run discovery'}</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-[11.5px]">
            <div className="rounded-[var(--radius-md)] border px-3 py-2" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-app)' }}>
              <div className="text-[var(--text-muted)]">YouTube searches left today</div>
              <div className="font-bold tabular-nums text-[var(--text-primary)]">
                {fmt(data.searchesLeft)} <span className="font-medium text-[var(--text-muted)]">(each run uses up to 10)</span>
              </div>
            </div>
            <div className="rounded-[var(--radius-md)] border px-3 py-2" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-app)' }}>
              <div className="text-[var(--text-muted)]">Quota used today</div>
              <div className="font-bold tabular-nums text-[var(--text-primary)]">
                {fmt(data.usage.used)} / {fmt(data.usage.limit)}
              </div>
            </div>
          </div>
          {data.searchesLeft <= 0 && !activeRun && (
            <p className="text-[11.5px] text-[#d97706]">
              Today&apos;s YouTube searches are used up (the Classify button in YT Sorting shares them). They reset at midnight
              Pacific time, about 1:30 PM IST.
            </p>
          )}

          {(activeRun || running) && run && (
            <div className="space-y-1.5" aria-live="polite">
              <div className="flex items-center justify-between text-[11.5px]">
                <span className="flex items-center gap-1.5 font-semibold text-[var(--text-secondary)]">
                  {running && <SFIcon icon={sfArrowClockwise} className="w-3 h-3 animate-spin" />}
                  {running ? 'Running' : 'Paused'} · search {Math.min(run.next_query + 1, run.queries.length)} of {run.queries.length}
                </span>
                <span className="tabular-nums text-[var(--text-muted)]">
                  {run.processed} / {run.target} channels
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                <div className="h-full rounded-full transition-[width] duration-300 ease-out" style={{ width: `${pct}%`, backgroundColor: 'var(--color-primary)' }} />
              </div>
              <p className="text-[11px] text-[var(--text-muted)]">
                {run.message || 'Starting…'} · {run.qualified} qualified, {run.needs_review} to review, {run.rejected} rejected,{' '}
                {run.already_in_crm} already in CRM
              </p>
              {!running && <p className="text-[11px] text-[var(--text-muted)]">This run was interrupted. Resume continues where it stopped.</p>}
            </div>
          )}

          {notice && (
            <div
              role={notice.tone === 'error' ? 'alert' : 'status'}
              className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] leading-relaxed px-3 py-2 rounded-[var(--radius-md)] border"
              style={
                notice.tone === 'error'
                  ? { backgroundColor: 'rgba(239, 68, 68, 0.08)', borderColor: 'rgba(239, 68, 68, 0.3)', color: '#dc2626' }
                  : { backgroundColor: 'rgba(25, 162, 0, 0.07)', borderColor: 'rgba(25, 162, 0, 0.3)', color: 'var(--color-primary)' }
              }
            >
              <span>{notice.text}</span>
              {notice.tone === 'success' && (
                <button type="button" onClick={onOpenProspects} className="font-semibold underline underline-offset-2 cursor-pointer">
                  See prospects
                </button>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <h3 className="text-xs font-bold text-[var(--text-secondary)]">Themes learned from your seeds</h3>
              {data.themes.length ? (
                <div className="flex flex-wrap gap-1.5">
                  {data.themes.map((t) => (
                    <span key={t} className="px-2 py-0.5 rounded-full text-[11px] font-semibold" style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-secondary)' }}>
                      {t}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] text-[var(--text-muted)]">Add seed playlists or videos to teach the engine what to look for.</p>
              )}
            </div>
            <div className="space-y-1.5">
              <h3 className="text-xs font-bold text-[var(--text-secondary)]">Next searches</h3>
              <ol className="text-[11.5px] text-[var(--text-secondary)] space-y-0.5 list-decimal list-inside">
                {data.nextSearches.map((q) => (
                  <li key={q.query}>
                    {q.query}{' '}
                    <span className="text-[10.5px] text-[var(--text-muted)]">({q.type === 'seed_theme' ? 'from your seeds' : 'industry list'})</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>

        {/* Activity */}
        <div className="ui-card p-4 space-y-2 min-w-0">
          <h2 className="text-xs font-bold text-[var(--text-primary)]">Recent activity</h2>
          {data.lastRun && (
            <p className="text-[11px] text-[var(--text-muted)]">
              Last run {when(data.lastRun.started_at)}: {data.lastRun.message}
            </p>
          )}
          <ul className="space-y-2 max-h-[420px] overflow-y-auto">
            {data.events.length === 0 && <li className="text-[11.5px] text-[var(--text-muted)]">Nothing yet.</li>}
            {data.events.map((e) => (
              <li key={e.id} className="text-[11.5px] leading-snug">
                <span className="block text-[var(--text-primary)]">{e.message}</span>
                <span className="text-[10.5px] text-[var(--text-muted)]">{when(e.created_at)}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
