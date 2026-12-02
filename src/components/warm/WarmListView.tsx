'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { SFIcon, sfChevronLeft, sfMagnifyingglass, sfXmark, sfEnvelope, sfPersonCropCircleBadgeCheckmark, sfDocument, sfArrowDownToLine } from '@/components/icons';
import { downloadXlsx } from '@/lib/export/xlsx';
import { YouTubeIcon, LinkedInIcon, WebsiteIcon } from '@/components/icons/BrandIcons';
import SelectBar from '@/components/common/SelectBar';
import YtSortingReviewButton from '@/components/warm/YtSortingReviewButton';
import PasteResearchModal from '@/components/warm/PasteResearchModal';
import { backToRadarAction, getWarmListAction, moveGoodToContactsAction, rateWarmLeadsAction, saveWarmLeadsAction } from '@/actions/warm';
import { TIER, initial as initialOf } from '@/lib/radar/format';
import { domainOf, parsePocs, RATINGS, WARM_EXPORT_HEADINGS, WARM_EXPORT_WIDTHS, warmExportRows, type WarmLead, type WarmRating } from '@/lib/warm/shared';

const GREEN = '#1d9e75';
const PAGE_SIZE = 50;
const RATE_STYLE: Record<WarmRating, { bg: string; fg: string }> = {
  good: { bg: GREEN, fg: '#fff' },
  bad: { bg: '#dc2626', fg: '#fff' },
  skip: { bg: '#6b7280', fg: '#fff' },
};

interface Props {
  list: { id: string; name: string; created_at: string };
  leads: WarmLead[];
  readOnly?: boolean;
}

/** One Warm Leads list, laid out like Feelz Bot's Warm list: rate each channel, write notes and Prime POC, paste research. */
export default function WarmListView({ list, leads: initialLeads, readOnly = false }: Props) {
  const [leads, setLeads] = useState(initialLeads);
  const [rating, setRating] = useState<'all' | WarmRating | 'none'>('all');
  const [tier, setTier] = useState<'' | 'A' | 'B' | 'C'>('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(0);
  const [ticked, setTicked] = useState<Set<string>>(() => new Set());
  const [editing, setEditing] = useState<WarmLead | null>(null);
  const [paste, setPaste] = useState(false);
  const [moveGood, setMoveGood] = useState(false);
  /** The last row ticked or unticked by hand, for Shift-click ranges. */
  const lastTick = useRef<string | null>(null);
  const [msg, setMsg] = useState<{ t: string; b: string; link?: { href: string; label: string } } | null>(null);

  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), msg.link ? 9000 : 4500);
    return () => clearTimeout(t);
  }, [msg]);

  /** Rows that left this page (moved or sent back): off the screen, nothing reloaded. */
  const dropRows = (ids: string[]) => {
    const gone = new Set(ids);
    setLeads((prev) => prev.filter((l) => !gone.has(l.id)));
    setTicked(new Set());
  };

  const reload = async () => {
    const r = await getWarmListAction(list.id);
    if (r.success) setLeads(r.leads);
  };

  const tierCount = (t: string) => leads.filter((l) => l.tier === t).length;
  const base = useMemo(() => leads.filter((l) => !tier || l.tier === tier), [leads, tier]);
  const count = (r: WarmRating | 'none') => base.filter((l) => (r === 'none' ? !l.rating : l.rating === r)).length;
  const researched = base.filter((l) => l.notes || l.prime_poc).length;
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return base.filter((l) => {
      if (rating === 'none' && l.rating) return false;
      if (rating !== 'all' && rating !== 'none' && l.rating !== rating) return false;
      if (!s) return true;
      return [l.name, l.company, l.website, l.notes, l.prime_poc, l.email].some((v) => (v || '').toLowerCase().includes(s));
    });
  }, [base, rating, q]);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const cur = Math.min(page, pages - 1);
  const pageRows = rows.slice(cur * PAGE_SIZE, cur * PAGE_SIZE + PAGE_SIZE);
  const goodToMove = leads.filter((l) => l.rating === 'good' && !l.moved_set_id).length;
  /** Ticked leads split by what Move to Contacts does with them: only the Good ones not moved yet go. */
  const tickedLeads = leads.filter((l) => ticked.has(l.id));
  const pick = {
    total: tickedLeads.length,
    good: tickedLeads.filter((l) => l.rating === 'good' && !l.moved_set_id),
    moved: tickedLeads.filter((l) => l.moved_set_id).length,
    bad: tickedLeads.filter((l) => !l.moved_set_id && l.rating === 'bad').length,
    skip: tickedLeads.filter((l) => !l.moved_set_id && l.rating === 'skip').length,
    unrated: tickedLeads.filter((l) => !l.moved_set_id && !l.rating).length,
  };
  const moveCount = pick.total ? pick.good.length : goodToMove;
  const unrated = leads.filter((l) => !l.rating && (!tier || l.tier === tier)).length;

  const setRatingFor = async (ids: string[], r: WarmRating | '') => {
    if (readOnly) return;
    const before = leads;
    setLeads((prev) => prev.map((l) => (ids.includes(l.id) ? { ...l, rating: r } : l)));
    for (let i = 0; i < ids.length; i += 100) {
      const res = await rateWarmLeadsAction(ids.slice(i, i + 100), r);
      if (!res.success) {
        setLeads(before);
        setMsg({ t: 'Heads up', b: res.error });
        return;
      }
    }
  };

  const saveEdit = async (lead: WarmLead, notes: string, poc: string) => {
    if (readOnly) return setEditing(null);
    // Only what was changed is sent, so a review Claude saved meanwhile is not overwritten
    const item: { id: string; notes?: string; prime_poc?: string } = { id: lead.id };
    if (notes !== lead.notes) item.notes = notes;
    if (poc !== lead.prime_poc) item.prime_poc = poc;
    if (item.notes === undefined && item.prime_poc === undefined) return setEditing(null);
    const res = await saveWarmLeadsAction([item]);
    if (!res.success || !res.results[0]?.ok) {
      setMsg({ t: 'Heads up', b: res.success ? res.results[0]?.error || 'Not saved' : res.error });
      return;
    }
    setLeads((prev) => prev.map((l) => (l.id === lead.id ? { ...l, ...item } : l)));
    setEditing(null);
  };

  const chip = (on: boolean) =>
    `px-2.5 py-[5px] rounded-[7px] text-[12.5px] cursor-pointer transition-colors ${on ? 'font-medium text-[var(--text-primary)] shadow-sm' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`;
  const th = 'sticky top-0 z-[1] text-left font-medium text-[11.5px] text-[var(--text-muted)] px-2 py-2.5 whitespace-nowrap';
  const td = 'px-2 py-[11px] border-t border-[var(--border-subtle)] align-middle';

  return (
    <div className="w-full min-w-0 space-y-3">
      <div className="flex items-center gap-2 flex-wrap">
        <Link href="/radar/warm" prefetch={false} className="w-8 h-8 grid place-items-center rounded-[8px] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]" aria-label="Back to Warm">
          <SFIcon icon={sfChevronLeft} className="w-3.5 h-3.5" />
        </Link>
        <Link href="/radar/warm" prefetch={false} className="text-[13px] text-[var(--text-secondary)] hover:underline">
          Warm
        </Link>
        <span className="text-[var(--text-muted)]">/</span>
        <h1 className="text-[16px] font-bold text-[var(--text-primary)] truncate max-w-[40vw]">{list.name}</h1>
        <div className="grow" />
        <button
          type="button"
          disabled={!leads.length}
          onClick={() => downloadXlsx(`warm-${list.name}`, 'Warm', WARM_EXPORT_HEADINGS, warmExportRows(leads), WARM_EXPORT_WIDTHS)}
          title="Export every channel in this set, with ratings, Prime POC and notes, to Excel"
          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[10px] border text-[13px] cursor-pointer text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] disabled:opacity-50"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <SFIcon icon={sfArrowDownToLine} className="w-3.5 h-3.5" /> Export
        </button>
        <YtSortingReviewButton listName={list.name} listId={list.id} path={`/radar/leads/${list.id}`} tiers={tier ? [tier] : []} unrated={unrated} />
        <button
          type="button"
          disabled={readOnly}
          onClick={() => setPaste(true)}
          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[10px] border text-[13px] font-medium cursor-pointer hover:brightness-[0.98] disabled:cursor-default"
          style={{ backgroundColor: 'rgba(124,92,219,0.1)', borderColor: 'rgba(124,92,219,0.35)', color: '#5b3fc4' }}
        >
          <SFIcon icon={sfDocument} className="w-3.5 h-3.5" /> Paste research
        </button>
        <button
          type="button"
          disabled={readOnly || !moveCount}
          onClick={() => setMoveGood(true)}
          title={
            pick.total
              ? moveCount
                ? `Move the ${moveCount} Good leads among the ${pick.total} ticked to Contacts`
                : 'None of the ticked leads is Good and still to move'
              : goodToMove
                ? 'Move all Good leads to Contacts (tick rows to move only some)'
                : 'Rate leads Good first'
          }
          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[10px] text-[13px] font-medium text-white cursor-pointer hover:brightness-95 disabled:opacity-60 disabled:cursor-default"
          style={{ backgroundColor: GREEN }}
        >
          <SFIcon icon={sfPersonCropCircleBadgeCheckmark} className="w-3.5 h-3.5" /> Move to Contacts
          <span className="ml-1 min-w-5 px-1.5 rounded-full text-[11px] leading-[18px] text-center" style={{ backgroundColor: 'rgba(255,255,255,0.25)' }}>
            {moveCount}
          </span>
        </button>
      </div>

      <div className="flex items-center gap-1 flex-wrap rounded-[10px] px-1.5 py-1 w-fit" style={{ backgroundColor: 'var(--bg-subtle)' }}>
        <span className="px-2 text-[11.5px] text-[var(--text-muted)]">Rating</span>
        {[{ value: 'all' as const, label: 'All', n: base.length }, ...RATINGS.map((r) => ({ value: r.value, label: r.label, n: count(r.value) })), { value: 'none' as const, label: 'Unrated', n: count('none') }].map((r) => (
          <button
            key={r.value}
            type="button"
            onClick={() => {
              setRating(r.value);
              setPage(0);
            }}
            className={chip(rating === r.value)}
            style={rating === r.value ? { backgroundColor: 'var(--bg-surface)' } : undefined}
          >
            {r.label} <span className="ml-1 text-[var(--text-muted)] tabular-nums">{r.n}</span>
          </button>
        ))}
        <span className="px-2 text-[11.5px] text-[var(--text-muted)] tabular-nums" title="Leads with notes or a Prime POC">
          {researched} of {base.length} researched
        </span>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <label className="relative">
          <SFIcon icon={sfMagnifyingglass} className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(0);
            }}
            placeholder="Search name, notes, POC, email"
            aria-label="Search"
            className="h-9 w-64 pl-8 pr-3 rounded-[10px] border text-[13px] bg-[var(--bg-surface)] text-[var(--text-primary)]"
            style={{ borderColor: 'var(--border-subtle)' }}
          />
        </label>
        <select
          value={tier}
          onChange={(e) => {
            setTier(e.target.value as '' | 'A' | 'B' | 'C');
            setPage(0);
          }}
          aria-label="Tier"
          className="h-9 px-3 rounded-[10px] border text-[13px] bg-[var(--bg-surface)] text-[var(--text-primary)] cursor-pointer"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <option value="">Tier: all ({leads.length})</option>
          {(['A', 'B', 'C'] as const).map((t) => (
            <option key={t} value={t}>
              {TIER[t].label} ({tierCount(t)})
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={readOnly}
          onClick={async () => {
            await reload();
            setMsg({ t: 'Refreshed', b: 'Showing the latest ratings, notes and Prime POCs.' });
          }}
          title="Load the latest ratings and notes, e.g. after the YT Sorting Review saved some"
          className="h-9 px-3 rounded-[10px] border text-[13px] cursor-pointer text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          Refresh
        </button>
        <div className="grow" />
        <div className="flex items-center gap-1 text-[12.5px] text-[var(--text-secondary)]">
          <button type="button" disabled={cur === 0} onClick={() => setPage(cur - 1)} className="w-7 h-7 rounded-[7px] cursor-pointer disabled:opacity-30 hover:bg-[var(--bg-surface-hover)]" aria-label="Previous page">
            ‹
          </button>
          <span className="tabular-nums">
            {cur + 1} / {pages}
          </span>
          <button type="button" disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)} className="w-7 h-7 rounded-[7px] cursor-pointer disabled:opacity-30 hover:bg-[var(--bg-surface-hover)]" aria-label="Next page">
            ›
          </button>
        </div>
      </div>

      <div className="rounded-[var(--radius-xl,16px)] border overflow-hidden" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
        <SelectBar
          selected={ticked.size}
          total={rows.length}
          onAll={() => setTicked(new Set(rows.map((l) => l.id)))}
          onNone={() => setTicked(new Set())}
          onRange={(lo, hi) => setTicked(new Set(rows.slice(lo, hi + 1).map((l) => l.id)))}
        >
          {ticked.size > 0 && (
            <span className="inline-flex items-center gap-1">
              <span className="text-[var(--text-muted)] mr-1">Mark</span>
              {RATINGS.map((r) => (
                <button
                  key={r.value}
                  type="button"
                  onClick={() => setRatingFor([...ticked], r.value)}
                  className="h-7 px-2.5 rounded-[7px] text-[12px] font-medium cursor-pointer text-white hover:brightness-95"
                  style={{ backgroundColor: RATE_STYLE[r.value].bg }}
                >
                  {r.label}
                </button>
              ))}
              <button type="button" onClick={() => setRatingFor([...ticked], '')} className="h-7 px-2.5 rounded-[7px] text-[12px] cursor-pointer" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                Clear
              </button>
              <button
                type="button"
                disabled={readOnly}
                onClick={async () => {
                  const ids = [...ticked];
                  for (let i = 0; i < ids.length; i += 100) {
                    const r = await backToRadarAction(ids.slice(i, i + 100));
                    if (!r.success) return setMsg({ t: 'Heads up', b: r.error });
                  }
                  dropRows(ids);
                  setMsg({ t: 'Back on Radar', b: `${ids.length} back in Needs review on YouTube Radar.` });
                }}
                className="h-7 px-2.5 rounded-[7px] text-[12px] cursor-pointer"
                style={{ backgroundColor: 'var(--bg-subtle)' }}
              >
                Back to Radar
              </button>

            </span>
          )}
        </SelectBar>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1180px] table-fixed border-collapse text-[13px]">
            <colgroup>
              <col style={{ width: 40 }} />
              <col style={{ width: 46 }} />
              <col style={{ width: '20%' }} />
              <col style={{ width: 150 }} />
              <col style={{ width: 110 }} />
              <col />
              <col style={{ width: '15%' }} />
              <col style={{ width: 118 }} />
              <col style={{ width: 120 }} />
              <col style={{ width: 80 }} />
            </colgroup>
            <thead style={{ backgroundColor: 'var(--bg-subtle)' }}>
              <tr>
                <th className={th}>
                  <input
                    type="checkbox"
                    aria-label="Tick this page"
                    checked={pageRows.length > 0 && pageRows.every((l) => ticked.has(l.id))}
                    onChange={(e) =>
                      setTicked((t) => {
                        const n = new Set(t);
                        pageRows.forEach((l) => (e.target.checked ? n.add(l.id) : n.delete(l.id)));
                        return n;
                      })
                    }
                    className="w-[15px] h-[15px] m-0 cursor-pointer accent-[#1d9e75]"
                  />
                </th>
                <th className={th}>#</th>
                <th className={th}>Company</th>
                <th className={th}>Tier</th>
                <th className={th}>Links</th>
                <th className={th}>Notes</th>
                <th className={th}>Prime POC</th>
                <th className={th}>Rating</th>
                <th className={th}>Email</th>
                <th className={th}>Stage</th>
              </tr>
            </thead>
            <tbody>
              {!pageRows.length && (
                <tr>
                  <td colSpan={10} className="py-10 text-center text-[13px] text-[var(--text-muted)]">
                    Nothing here.
                  </td>
                </tr>
              )}
              {pageRows.map((l, i) => {
                const t = TIER[l.tier];
                const pocs = parsePocs(l.prime_poc);
                const n = cur * PAGE_SIZE + i + 1;
                return (
                  <tr key={l.id} className="hover:bg-[var(--bg-surface-hover)]">
                    <td className={td}>
                      <input
                        type="checkbox"
                        aria-label={`Tick ${l.company || l.name}`}
                        checked={ticked.has(l.id)}
                        title="Shift-click to tick every row between this one and the last one you clicked"
                        onChange={(e) => {
                          const on = !ticked.has(l.id);
                          const from = lastTick.current ? rows.findIndex((x) => x.id === lastTick.current) : -1;
                          const to = rows.findIndex((x) => x.id === l.id);
                          const shift = (e.nativeEvent as MouseEvent).shiftKey && from >= 0 && to >= 0;
                          setTicked((s) => {
                            const x = new Set(s);
                            const ids = shift ? rows.slice(Math.min(from, to), Math.max(from, to) + 1).map((r) => r.id) : [l.id];
                            ids.forEach((id) => (on ? x.add(id) : x.delete(id)));
                            return x;
                          });
                          lastTick.current = l.id;
                        }}
                        onMouseDown={(e) => e.shiftKey && e.preventDefault()}
                        className="w-[15px] h-[15px] m-0 cursor-pointer accent-[#1d9e75]"
                      />
                    </td>
                    <td className={`${td} text-[12px] text-[var(--text-muted)] tabular-nums`}>{n}</td>
                    <td className={td}>
                      <span className="flex items-center gap-2 min-w-0">
                        <span className="w-6 h-6 rounded-[6px] flex-none grid place-items-center text-[11px] font-semibold" style={{ backgroundColor: 'rgba(55,138,221,0.13)', color: '#1d5fa5' }} aria-hidden>
                          {initialOf(l.company || l.name)}
                        </span>
                        <span className="min-w-0">
                          <span className="block font-semibold text-[var(--text-primary)] truncate" title={l.company || l.name}>
                            {l.company || l.name}
                          </span>
                          <span className="block text-[11.5px] text-[var(--text-muted)] truncate">{domainOf(l.website) || l.name}</span>
                        </span>
                      </span>
                    </td>
                    <td className={td}>
                      {t ? (
                        <span className="inline-block text-[11.5px] font-semibold px-2 py-[2px] rounded-full whitespace-nowrap" style={{ color: t.color, backgroundColor: `color-mix(in srgb, ${t.color} 12%, transparent)` }}>
                          Tier {t.label}
                        </span>
                      ) : (
                        <span className="text-[var(--text-muted)]">–</span>
                      )}
                    </td>
                    <td className={td}>
                      <span className="flex items-center gap-1.5">
                        <a href={l.youtube} target="_blank" rel="noopener noreferrer" style={{ color: '#ff0033' }} title="YouTube channel">
                          <YouTubeIcon className="w-[17px] h-[17px]" />
                        </a>
                        {l.linkedin ? (
                          <a href={l.linkedin} target="_blank" rel="noopener noreferrer" style={{ color: '#0a66c2' }} title="LinkedIn">
                            <LinkedInIcon className="w-4 h-4" />
                          </a>
                        ) : (
                          <span className="text-[var(--text-muted)] opacity-40" title="No LinkedIn found">
                            <LinkedInIcon className="w-4 h-4" />
                          </span>
                        )}
                        {l.website ? (
                          <a href={l.website} target="_blank" rel="noopener noreferrer" style={{ color: '#1d5fa5' }} title={l.website}>
                            <WebsiteIcon className="w-4 h-4" />
                          </a>
                        ) : (
                          <span className="text-[var(--text-muted)] opacity-40" title="No website found">
                            <WebsiteIcon className="w-4 h-4" />
                          </span>
                        )}
                      </span>
                    </td>
                    <td className={td}>
                      <button type="button" onClick={() => setEditing(l)} className="w-full text-left cursor-pointer" title={l.notes || 'Add notes'}>
                        {l.notes ? <span className="line-clamp-2 text-[12.5px] text-[var(--text-secondary)] whitespace-pre-line">{l.notes}</span> : <span className="text-[var(--text-muted)]">Add notes</span>}
                      </button>
                    </td>
                    <td className={td}>
                      <button type="button" onClick={() => setEditing(l)} className="w-full text-left cursor-pointer" title={l.prime_poc || 'Add POC'}>
                        {pocs.length ? (
                          <span className="block text-[12.5px] truncate">
                            <span className="font-medium text-[var(--text-primary)]">{pocs[0].name}</span>
                            {pocs[0].title && <span className="text-[var(--text-secondary)]"> – {pocs[0].title}</span>}
                            {pocs.length > 1 && <span className="text-[var(--text-muted)]"> +{pocs.length - 1}</span>}
                          </span>
                        ) : (
                          <span className="text-[var(--text-muted)]">Add POC</span>
                        )}
                      </button>
                    </td>
                    <td className={td}>
                      <span className="inline-flex rounded-[8px] p-[3px] gap-[2px]" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                        {RATINGS.map((r) => {
                          const on = l.rating === r.value;
                          return (
                            <button
                              key={r.value}
                              type="button"
                              title={r.label}
                              aria-pressed={on}
                              onClick={() => setRatingFor([l.id], on ? '' : r.value)}
                              className="w-7 h-6 rounded-[6px] text-[11.5px] font-semibold cursor-pointer transition-colors"
                              style={on ? { backgroundColor: RATE_STYLE[r.value].bg, color: RATE_STYLE[r.value].fg } : { color: 'var(--text-secondary)' }}
                            >
                              {r.short}
                            </button>
                          );
                        })}
                      </span>
                    </td>
                    <td className={td}>
                      <span className="inline-flex items-center gap-1">
                        <span className="inline-block whitespace-nowrap px-2 py-[2px] rounded-full text-[11.5px] text-[var(--text-secondary)]" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                          {l.email_status || 'Not searched'}
                        </span>
                        {l.email && (
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(l.email);
                              setMsg({ t: 'Copied', b: `${l.email} (the channel's own address) is copied.` });
                            }}
                            title={`Channel address: ${l.email} · click to copy`}
                            className="cursor-pointer"
                            style={{ color: GREEN }}
                          >
                            <SFIcon icon={sfEnvelope} className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </span>
                    </td>
                    <td className={`${td} text-[12.5px] text-[var(--text-secondary)]`}>
                      {l.moved_set_id ? (
                        <Link href={`/radar/contacts?set=${l.moved_set_id}`} prefetch={false} className="underline" style={{ color: GREEN }}>
                          In Contacts
                        </Link>
                      ) : (
                        l.stage === 'new' ? 'New' : l.stage
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="px-3.5 py-2 border-t text-[11.5px] text-[var(--text-muted)]" style={{ borderColor: 'var(--border-subtle)' }}>
          Click Notes or Prime POC to edit · G, B, S rate a lead (click again to clear)
        </div>
      </div>

      {editing && <LeadEditor lead={editing} onClose={() => setEditing(null)} onSave={saveEdit} />}
      {paste && (
        <PasteResearchModal
          listId={list.id}
          listName={list.name}
          leadCount={leads.length}
          onClose={() => setPaste(false)}
          onSaved={async (saved) => {
            setPaste(false);
            setMsg({ t: 'Saved', b: `${saved} lead${saved === 1 ? '' : 's'} updated from the pasted research.` });
            await reload();
          }}
        />
      )}
      {moveGood && (
        <MoveGoodModal
          count={moveCount}
          picked={pick.total ? { total: pick.total, bad: pick.bad, skip: pick.skip, unrated: pick.unrated, moved: pick.moved } : null}
          defaultName={list.name}
          onClose={() => setMoveGood(false)}
          onMove={async (name) => {
            const ids = pick.total ? pick.good.map((l) => l.id) : undefined;
            const r = await moveGoodToContactsAction(list.id, name, ids);
            if (!r.success) return r.error;
            setMoveGood(false);
            const only = ids ? new Set(ids) : null;
            setLeads((prev) =>
              prev.map((l) => (l.rating === 'good' && !l.moved_set_id && (!only || only.has(l.id)) ? { ...l, moved_set_id: r.setId, stage: 'moved' } : l))
            );
            if (only) setTicked(new Set());
            setMsg({ t: 'Moved to Contacts', b: `${r.moved} Good lead${r.moved === 1 ? '' : 's'} are in Contacts.`, link: { href: `/radar/contacts?set=${r.setId}`, label: 'Open Contacts' } });
            return '';
          }}
        />
      )}
      {msg && (
        <div role="status" className="fixed bottom-5 right-5 z-[99990] max-w-sm rounded-[12px] border shadow-lg px-4 py-3 text-[12.5px]" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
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

function Modal({ title, onClose, children, footer }: { title: string; onClose: () => void; children: React.ReactNode; footer: React.ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="amp-modal-scrim fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/50" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()} className="amp-modal w-full max-w-xl rounded-[var(--radius-xl)] border shadow-2xl overflow-hidden animate-morph-modal" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
        <div className="px-5 py-3.5 border-b flex items-center justify-between" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-app)' }}>
          <h3 className="text-sm font-bold text-[var(--color-table-title)] truncate">{title}</h3>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)] cursor-pointer">
            <SFIcon icon={sfXmark} className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 space-y-3 text-[12.5px] text-[var(--text-secondary)]">{children}</div>
        <div className="px-5 py-3.5 border-t flex justify-end gap-2" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-app)' }}>
          {footer}
        </div>
      </div>
    </div>
  );
}

function LeadEditor({ lead, onClose, onSave }: { lead: WarmLead; onClose: () => void; onSave: (l: WarmLead, notes: string, poc: string) => Promise<void> }) {
  const [notes, setNotes] = useState(lead.notes);
  const [poc, setPoc] = useState(lead.prime_poc);
  const [busy, setBusy] = useState(false);
  return (
    <Modal
      title={lead.company || lead.name}
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className="px-3.5 py-1.5 rounded-[var(--radius-md)] border text-xs font-semibold cursor-pointer" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await onSave(lead, notes, poc);
              setBusy(false);
            }}
            className="px-3.5 py-1.5 rounded-[var(--radius-md)] text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
            style={{ backgroundColor: GREEN }}
          >
            {busy ? 'Saving…' : 'Save'}
          </button>
        </>
      }
    >
      <label className="block">
        <span className="block font-semibold text-[var(--text-primary)] mb-1">Notes and mail angle</span>
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={12} className="w-full rounded-[10px] border p-3 text-[12.5px] bg-[var(--bg-surface)] text-[var(--text-primary)]" style={{ borderColor: 'var(--border-subtle)' }} />
      </label>
      <label className="block">
        <span className="block font-semibold text-[var(--text-primary)] mb-1">Prime POC</span>
        <input value={poc} onChange={(e) => setPoc(e.target.value)} placeholder="Jane Doe – Founder; Sam Ortiz – CMO" className="w-full h-9 px-3 rounded-[10px] border text-[13px] bg-[var(--bg-surface)] text-[var(--text-primary)]" style={{ borderColor: 'var(--border-subtle)' }} />
      </label>
    </Modal>
  );
}

function MoveGoodModal({
  count,
  picked,
  defaultName,
  onClose,
  onMove,
}: {
  count: number;
  /** When rows are ticked: how many, and what is skipped among them. */
  picked: { total: number; bad: number; skip: number; unrated: number; moved: number } | null;
  defaultName: string;
  onClose: () => void;
  onMove: (name: string) => Promise<string>;
}) {
  const skipped = picked
    ? [
        [picked.bad, 'Bad'],
        [picked.skip, 'Skip'],
        [picked.unrated, 'not rated yet'],
        [picked.moved, 'already in Contacts'],
      ].filter(([n]) => (n as number) > 0)
    : [];
  const [name, setName] = useState(defaultName);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  return (
    <Modal
      title={`Move ${count} Good lead${count === 1 ? '' : 's'} to Contacts`}
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className="px-3.5 py-1.5 rounded-[var(--radius-md)] border text-xs font-semibold cursor-pointer" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
            Cancel
          </button>
          <button
            type="button"
            disabled={busy || !name.trim()}
            onClick={async () => {
              setBusy(true);
              setErr(await onMove(name.trim()));
              setBusy(false);
            }}
            className="px-3.5 py-1.5 rounded-[var(--radius-md)] text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
            style={{ backgroundColor: GREEN }}
          >
            {busy ? 'Moving…' : picked ? `Continue: move ${count}` : 'Move to Contacts'}
          </button>
        </>
      }
    >
      {picked && (
        <div className="rounded-[10px] border px-3 py-2.5 text-[12.5px]" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-subtle)' }}>
          <b className="block text-[var(--text-primary)]">
            Out of {picked.total} ticked, {count} {count === 1 ? 'is' : 'are'} Good and will move.
          </b>
          {skipped.length > 0 && (
            <span className="block text-[var(--text-secondary)] mt-0.5">
              Skipping {skipped.map(([n, label]) => `${n} ${label}`).join(', ')}.
            </span>
          )}
        </div>
      )}
      <p>The Good leads go to Contacts with their notes and Prime POC. There you find each person and their email. Moving more leads under the same name adds them to that contact set.</p>
      <label className="block">
        <span className="block font-semibold text-[var(--text-primary)] mb-1">Contact set name</span>
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} className="w-full h-9 px-3 rounded-[10px] border text-[13px] bg-[var(--bg-surface)] text-[var(--text-primary)]" style={{ borderColor: 'var(--border-subtle)' }} />
      </label>
      {err && <p className="text-[12px] text-[#b45309]">{err}</p>}
    </Modal>
  );
}
