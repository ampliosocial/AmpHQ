'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { SFIcon, sfArrowDownToLine, sfTrayAndArrowUp, sfDotRadiowavesLeftAndRight, sfFlame } from '@/components/icons';
import RadarTable from '@/components/radar/RadarTable';
import UploadRadarModal from '@/components/radar/UploadRadarModal';
import MoveToWarmLeadsModal from '@/components/radar/MoveToWarmLeadsModal';
import SelectBar from '@/components/common/SelectBar';
import { getRadarDataAction, getRadarDetailAction, getRadarExportAction, radarActAction, type RadarData } from '@/actions/radar';
import { downloadRadarXlsx } from '@/lib/radar/exportXlsx';
import { RADAR_LANES, type RadarChannel, type RadarExtra, type RadarListKey } from '@/lib/radar/shared';

const GREEN = '#1d9e75';
type Msg = { t: string; b: string; link?: { href: string; label: string } } | null;

interface Props {
  initial: RadarData;
  /** 'radar': the four Radar lists. 'warm': the channels added from Radar, waiting to go into a Warm Leads list. */
  mode?: 'radar' | 'warm';
  /** The preview page shows the layout without saving anything. */
  readOnly?: boolean;
}

/** YouTube Radar and Warm: channels from the Feelz Bot Radar export, shown as on Feelz Bot's Radar page. */
export default function RadarView({ initial, mode = 'radar', readOnly = false }: Props) {
  const warm = mode === 'warm';
  const [lane, setLane] = useState<RadarListKey>(warm ? 'added' : 'review');
  const [counts, setCounts] = useState(initial.counts);
  const [channels, setChannels] = useState<RadarChannel[]>(initial.channels);
  const [ready, setReady] = useState(initial.ready);
  const [loading, setLoading] = useState(false);
  const [ticked, setTicked] = useState<Set<string>>(() => new Set());
  const [selected, setSelected] = useState<string | null>(null);
  const [detail, setDetail] = useState<RadarExtra | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const [upload, setUpload] = useState(false);
  const [moving, setMoving] = useState<string[] | null>(null);
  /** The row whose details are being loaded; a slower earlier answer is ignored. */
  const wanted = useRef<string | null>(null);

  const load = useCallback(async (k: RadarListKey) => {
    setLoading(true);
    const res = await getRadarDataAction(k);
    setLoading(false);
    if (!res.success) {
      setMsg({ t: 'Heads up', b: res.error });
      return;
    }
    setReady(res.ready);
    setCounts(res.counts);
    setChannels(res.channels);
  }, []);

  const switchLane = (k: RadarListKey) => {
    setLane(k);
    setTicked(new Set());
    setSelected(null);
    setDetail(null);
    if (!readOnly) load(k);
  };

  // Opening a row loads its long text (why it fits, watch out, about)
  const selectRow = (id: string | null) => {
    setSelected(id);
    setDetail(null);
    wanted.current = id;
    if (!id || readOnly) return;
    getRadarDetailAction(id).then((r) => {
      if (r.success && wanted.current === id) setDetail(r.extra);
    });
  };

  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), msg.link ? 9000 : 4500);
    return () => clearTimeout(t);
  }, [msg]);

  /** Takes channels off the screen and moves their count, without reloading anything. */
  const removeLocally = (ids: string[], to: RadarListKey | 'listed' | null) => {
    const gone = new Set(ids);
    setChannels((prev) => prev.filter((c) => !gone.has(c.id)));
    setTicked(new Set());
    if (selected && gone.has(selected)) setSelected(null);
    setCounts((prev) => {
      const next = { ...prev, [lane]: Math.max(0, prev[lane] - ids.length) };
      if (to && to !== 'listed') next[to] += ids.length;
      return next;
    });
  };

  const act = async (ids: string[], what: 'add' | 'skip' | 'restore') => {
    if (readOnly || !ids.length) return;
    setBusy(ids.length === 1 ? `${what}:${ids[0]}` : what);
    // Sent 100 at a time so each request stays short (ticking a whole list can be 500+ channels)
    const doneIds: string[] = [];
    let error = '';
    for (let i = 0; i < ids.length; i += 100) {
      const part = ids.slice(i, i + 100);
      const r = await radarActAction(part, what);
      if (!r.success) {
        error = r.error;
        break;
      }
      doneIds.push(...part);
    }
    setBusy(null);
    if (error) setMsg({ t: 'Heads up', b: error });
    if (!doneIds.length) return;
    removeLocally(doneIds, what === 'add' ? 'added' : what === 'skip' ? 'skipped' : 'review');
    if (what === 'add') {
      setMsg({ t: 'Added to Warm', b: `${doneIds.length} ${doneIds.length === 1 ? 'channel' : 'channels'} moved to Warm.`, link: { href: '/radar/warm', label: 'Open Warm' } });
    }
  };

  const exportList = async () => {
    if (readOnly) return;
    setBusy('export');
    const res = await getRadarExportAction(lane);
    setBusy(null);
    if (!res.success) {
      setMsg({ t: 'Heads up', b: res.error });
      return;
    }
    await downloadRadarXlsx(res.rows, warm ? 'Warm' : RADAR_LANES.find(([k]) => k === lane)?.[1] || lane);
  };

  const toggle = (id: string) =>
    setTicked((t) => {
      const n = new Set(t);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const allTicked = channels.length > 0 && channels.every((c) => ticked.has(c.id));
  const canAct = lane === 'review' || lane === 'qualified';
  const picked = useMemo(() => channels.find((c) => c.id === selected) || null, [channels, selected]);
  const n = ticked.size;

  const soft = 'h-8 px-3 rounded-[8px] text-[12.5px] cursor-pointer disabled:opacity-50 text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]';
  const solid = 'h-8 px-3 rounded-[8px] text-[12.5px] font-medium text-white cursor-pointer disabled:opacity-50 hover:brightness-95';

  return (
    <div className="w-full min-w-0 space-y-4">
      <div className="flex items-center gap-3 flex-wrap">
        <span className="w-9 h-9 rounded-[10px] grid place-items-center" style={{ backgroundColor: warm ? 'rgba(234,88,12,0.12)' : 'rgba(29,158,117,0.12)', color: warm ? '#c2410c' : GREEN }}>
          <SFIcon icon={warm ? sfFlame : sfDotRadiowavesLeftAndRight} className="w-[18px] h-[18px]" />
        </span>
        <div className="min-w-0">
          <h1 className="text-[17px] font-bold text-[var(--text-primary)]">{warm ? 'Warm' : 'YouTube Radar'}</h1>
          <p className="text-[12px] text-[var(--text-muted)]">
            {warm
              ? 'Channels added from YouTube Radar. Tick them (or a row range) and move them into a named Warm Leads list for review.'
              : 'Channels found by Feelz Bot, shared with the team. Add the good ones to Warm, skip the rest.'}
          </p>
        </div>
        <div className="grow" />
        {!warm && (
          <button
            type="button"
            disabled={readOnly}
            onClick={() => setUpload(true)}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[8px] text-[12.5px] font-semibold text-white cursor-pointer hover:brightness-95 active:scale-[0.97] disabled:cursor-default"
            style={{ backgroundColor: GREEN }}
          >
            <SFIcon icon={sfTrayAndArrowUp} className="w-3.5 h-3.5" />
            Upload Radar Excel
          </button>
        )}
      </div>

      {!ready && (
        <div className="rounded-[12px] border px-4 py-3 text-[12.5px]" style={{ borderColor: 'rgba(180,83,9,0.3)', backgroundColor: 'rgba(239,159,39,0.08)', color: '#854f0b' }}>
          {initial.note || 'Run supabase/radar_channels.sql in Supabase (SQL Editor) to switch on YouTube Radar.'}
        </div>
      )}

      <div className="rounded-[var(--radius-xl,16px)] border overflow-hidden flex flex-col" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
        <div className="flex items-center gap-2 px-3.5 py-2.5 border-b flex-wrap" style={{ borderColor: 'var(--border-subtle)' }}>
          {warm ? (
            <span className="px-2.5 py-[5px] rounded-[6px] text-[12.5px] font-medium text-[var(--text-primary)]" style={{ backgroundColor: 'var(--bg-subtle)' }}>
              Waiting for a list <span className="ml-1 text-[var(--text-muted)] tabular-nums">{counts.added.toLocaleString()}</span>
            </span>
          ) : (
            <div className="flex gap-1" role="tablist" aria-label="Radar lists">
              {RADAR_LANES.map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  aria-selected={lane === k}
                  onClick={() => switchLane(k)}
                  className="px-2.5 py-[5px] rounded-[6px] text-[12.5px] cursor-pointer transition-colors"
                  style={lane === k ? { backgroundColor: 'var(--bg-subtle)', color: 'var(--text-primary)', fontWeight: 500 } : { color: 'var(--text-secondary)' }}
                >
                  {label} <span className="ml-1 text-[var(--text-muted)] tabular-nums">{counts[k].toLocaleString()}</span>
                </button>
              ))}
            </div>
          )}
          <div className="grow" />
          {!warm && (
            <Link href="/radar/warm" prefetch={false} className="text-[12.5px] mr-1 hover:underline" style={{ color: '#c2410c' }}>
              Warm {counts.added.toLocaleString()}
            </Link>
          )}
          <button
            type="button"
            disabled={!counts[lane] || busy === 'export'}
            onClick={exportList}
            title="Download every channel in this list with all its details, as Excel"
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[8px] text-[12.5px] cursor-pointer disabled:opacity-50 disabled:cursor-default text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
            style={{ backgroundColor: 'var(--bg-subtle)' }}
          >
            <SFIcon icon={sfArrowDownToLine} className="w-3.5 h-3.5" />
            {busy === 'export' ? 'Exporting…' : `Export ${counts[lane] ? counts[lane].toLocaleString() : ''}`}
          </button>
        </div>

        {lane !== 'not_fit' && channels.length > 0 && (
          <SelectBar
            selected={n}
            total={channels.length}
            onAll={() => setTicked(new Set(channels.map((c) => c.id)))}
            onNone={() => setTicked(new Set())}
            onRange={(lo, hi) => setTicked(new Set(channels.slice(lo, hi + 1).map((c) => c.id)))}
          >
            {n > 0 && canAct && (
              <>
                <button type="button" disabled={!!busy} onClick={() => act([...ticked], 'add')} className={solid} style={{ backgroundColor: GREEN }}>
                  {busy === 'add' ? 'Adding…' : `Add ${n} to Warm`}
                </button>
                <button type="button" disabled={!!busy} onClick={() => act([...ticked], 'skip')} className={soft} style={{ backgroundColor: 'var(--bg-subtle)' }}>
                  Skip {n}
                </button>
              </>
            )}
            {n > 0 && lane === 'skipped' && (
              <button type="button" disabled={!!busy} onClick={() => act([...ticked], 'restore')} className={soft} style={{ backgroundColor: 'var(--bg-subtle)' }}>
                Bring back {n}
              </button>
            )}
            {n > 0 && warm && (
              <>
                <button type="button" disabled={!!busy || readOnly} onClick={() => setMoving([...ticked])} className={solid} style={{ backgroundColor: GREEN }}>
                  Move {n} to Warm Leads
                </button>
                <button type="button" disabled={!!busy} onClick={() => act([...ticked], 'restore')} className={soft} style={{ backgroundColor: 'var(--bg-subtle)' }}>
                  Back to Radar
                </button>
              </>
            )}
          </SelectBar>
        )}

        <div className="overflow-x-auto">
          {loading ? (
            <div className="py-10 text-center text-[13px] text-[var(--text-muted)]">Loading…</div>
          ) : !channels.length ? (
            <div className="py-10 text-center text-[13px] text-[var(--text-muted)]">
              {warm
                ? 'Nothing in Warm. On YouTube Radar, tick channels and press Add to Warm.'
                : lane === 'review'
                  ? 'Nothing to review. Upload a Radar Excel from Feelz Bot to start.'
                  : 'Empty.'}
            </div>
          ) : (
            <div className="min-w-[1160px]">
              <RadarTable
                lane={lane}
                channels={channels}
                ticked={ticked}
                selected={selected}
                busy={busy}
                onTick={toggle}
                onTickAll={() => setTicked(allTicked ? new Set() : new Set(channels.map((c) => c.id)))}
                onSelect={selectRow}
                onAct={act}
                onCopyEmail={(email) => {
                  navigator.clipboard?.writeText(email);
                  setMsg({ t: 'Copied', b: `${email} is copied.` });
                }}
              />
            </div>
          )}
        </div>

        {picked && (
          <div className="px-4 py-3 border-t text-[12.5px] space-y-1" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-subtle)' }}>
            <div className="truncate">
              <b className="font-semibold text-[var(--text-primary)]">{picked.name}</b>
              <span className="text-[var(--text-secondary)]">
                {picked.subscribers != null ? ` · ${picked.subscribers.toLocaleString()} subscribers` : ''}
                {picked.country ? ` · ${picked.country}` : ''}
                {detail?.latest_title ? ` · latest "${detail.latest_title}"` : ''}
                {picked.website ? ` · ${picked.website.replace(/^https?:\/\//, '')}` : ''}
              </span>
            </div>
            {detail ? (
              <>
                {detail.why_it_fits && (
                  <p className="text-[var(--text-secondary)]">
                    <span className="font-medium" style={{ color: GREEN }}>Why it fits: </span>
                    {detail.why_it_fits}
                  </p>
                )}
                {detail.watch_out && (
                  <p className="text-[var(--text-secondary)]">
                    <span className="font-medium text-[#b45309]">Watch out: </span>
                    {detail.watch_out}
                  </p>
                )}
                {detail.about && <p className="text-[var(--text-muted)] line-clamp-2">{detail.about}</p>}
              </>
            ) : (
              !readOnly && <p className="text-[var(--text-muted)]">Loading details…</p>
            )}
          </div>
        )}
      </div>

      {upload && (
        <UploadRadarModal
          defaultLane={lane === 'added' ? 'review' : lane}
          onClose={() => setUpload(false)}
          onDone={(k, summary) => {
            setUpload(false);
            setMsg({ t: 'Uploaded', b: summary });
            if (k === lane) load(k);
            else switchLane(k);
          }}
        />
      )}

      {moving && (
        <MoveToWarmLeadsModal
          ids={moving}
          onClose={() => setMoving(null)}
          onDone={(moved, listId, listName) => {
            setMoving(null);
            if (moved) {
              removeLocally(moving.slice(0, moved), 'listed');
              setMsg({ t: 'Moved', b: `${moved} ${moved === 1 ? 'channel' : 'channels'} in "${listName}".`, link: { href: `/radar/leads/${listId}`, label: 'Open list' } });
            }
          }}
        />
      )}

      {msg && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-[99990] max-w-sm rounded-[12px] border shadow-lg px-4 py-3 text-[12.5px]"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <b className="block text-[var(--text-primary)] mb-0.5">{msg.t}</b>
          <span className="text-[var(--text-secondary)]">{msg.b}</span>
          {msg.link && (
            <Link href={msg.link.href} prefetch={false} className="ml-2 font-semibold underline" style={{ color: GREEN }}>
              {msg.link.label}
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
