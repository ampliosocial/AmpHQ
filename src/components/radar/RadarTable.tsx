'use client';

import React from 'react';
import { SFIcon, sfEnvelope } from '@/components/icons';
import { YouTubeIcon, LinkedInIcon, WebsiteIcon } from '@/components/icons/BrandIcons';
import { KIND, TIER, compact, initial, lastLabel, rhythmLabel } from '@/lib/radar/format';
import type { RadarChannel, RadarListKey } from '@/lib/radar/shared';

interface Props {
  /** Which list is open; 'added' is Warm. */
  lane: RadarListKey;
  channels: RadarChannel[];
  ticked: ReadonlySet<string>;
  selected: string | null;
  busy: string | null;
  onTick: (id: string) => void;
  onTickAll: () => void;
  onSelect: (id: string | null) => void;
  onAct: (ids: string[], what: 'add' | 'skip' | 'restore') => void;
  onCopyEmail: (email: string) => void;
}

const GREEN = '#1d9e75';
const icon = 'inline-grid place-items-center w-7 h-7 rounded-[8px]';

/** The channel table, laid out as on Feelz Bot's YouTube Radar page. */
export default function RadarTable({ lane, channels, ticked, selected, busy, onTick, onTickAll, onSelect, onAct, onCopyEmail }: Props) {
  const canAct = lane === 'review' || lane === 'qualified';
  const canTick = lane !== 'not_fit';
  const allTicked = channels.length > 0 && channels.every((c) => ticked.has(c.id));

  return (
    <table className="w-full table-fixed border-collapse text-[13px]">
      <colgroup>
        <col style={{ width: 40 }} />
        <col style={{ width: 46 }} />
        <col style={{ width: '24%' }} />
        <col style={{ width: '10%' }} />
        <col style={{ width: '10%' }} />
        <col style={{ width: '13%' }} />
        <col style={{ width: '9%' }} />
        <col style={{ width: '7%' }} />
        <col style={{ width: '13%' }} />
        <col style={{ width: '7%' }} />
        <col style={{ width: canAct || lane === 'skipped' ? 140 : 0 }} />
      </colgroup>
      <thead>
        <tr className="text-left text-[11.5px] text-[var(--text-muted)]">
          {['', '#', 'Channel', 'Type', 'Tier', 'Videos', 'Length', 'Last', 'Links', 'Score', ''].map((h, i) => (
            <th key={i} className="sticky top-0 z-[1] font-medium px-2 py-2 whitespace-nowrap" style={{ backgroundColor: 'var(--bg-subtle)' }}>
              {i === 0 && canTick ? (
                <input type="checkbox" aria-label="Tick all" checked={allTicked} onChange={onTickAll} className="w-[15px] h-[15px] m-0 cursor-pointer accent-[#1d9e75]" />
              ) : (
                h
              )}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {channels.map((c, i) => {
          const kind = KIND[c.kind] || KIND.unclear;
          const tier = TIER[c.tier];
          const on = selected === c.id;
          return (
            <tr
              key={c.id}
              onClick={() => onSelect(on ? null : c.id)}
              className="cursor-pointer hover:bg-[var(--bg-surface-hover)]"
              style={on ? { backgroundColor: 'rgba(55, 138, 221, 0.08)' } : undefined}
            >
              <td className="px-2 py-[9px] border-t border-[var(--border-subtle)] align-middle" onClick={(e) => e.stopPropagation()}>
                {canTick && (
                  <input type="checkbox" aria-label={`Tick ${c.name}`} checked={ticked.has(c.id)} onChange={() => onTick(c.id)} className="w-[15px] h-[15px] m-0 cursor-pointer accent-[#1d9e75]" />
                )}
              </td>
              <td className="px-2 py-[9px] border-t border-[var(--border-subtle)] align-middle text-[12px] text-[var(--text-muted)] tabular-nums">{i + 1}</td>
              <td className="px-2 py-[9px] border-t border-[var(--border-subtle)] align-middle">
                <span className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-[30px] h-[30px] rounded-full flex-none grid place-items-center text-[12.5px] font-semibold"
                    style={{ backgroundColor: 'rgba(55, 138, 221, 0.13)', color: '#1d5fa5' }}
                    aria-hidden
                  >
                    {initial(c.name)}
                  </span>
                  <span className="flex flex-col min-w-0 leading-[1.3]">
                    <span className="font-medium text-[var(--text-primary)] break-words">{c.name}</span>
                    <small className="text-[11.5px] text-[var(--text-muted)]">
                      {c.subscribers != null ? `${compact(c.subscribers)} subscribers` : ''}
                      {c.country ? ` · ${c.country}` : ''}
                    </small>
                  </span>
                </span>
              </td>
              <td className="px-2 py-[9px] border-t border-[var(--border-subtle)] align-middle">
                <span className="inline-block w-[88px] max-w-full text-center text-[11.5px] font-medium py-[2px] rounded-full" style={{ backgroundColor: kind.bg, color: kind.fg }}>
                  {kind.label}
                </span>
              </td>
              <td className="px-2 py-[9px] border-t border-[var(--border-subtle)] align-middle">
                {tier ? (
                  <span
                    className="inline-block text-[11px] font-semibold px-2 py-[2px] rounded-[6px] whitespace-nowrap"
                    title={tier.title}
                    style={{ color: tier.color, backgroundColor: `color-mix(in srgb, ${tier.color} 12%, transparent)` }}
                  >
                    {tier.label}
                  </span>
                ) : (
                  <span className="text-[var(--text-muted)]">–</span>
                )}
              </td>
              <td className="px-2 py-[9px] border-t border-[var(--border-subtle)] align-middle">
                {c.total_videos != null ? <b className="font-medium text-[var(--text-primary)]">{compact(c.total_videos)} videos</b> : <span className="text-[var(--text-muted)]">–</span>}
                {c.long_n != null || c.shorts_n != null ? (
                  <div className="flex gap-1.5 mt-[3px] text-[11.5px] whitespace-nowrap" title="Among the newest videos">
                    <span style={{ color: '#1d5fa5' }}>{c.long_n ?? 0} long</span>
                    <span style={{ color: '#e0112b' }}>{c.shorts_n ?? 0} Shorts</span>
                  </div>
                ) : null}
              </td>
              <td className="px-2 py-[9px] border-t border-[var(--border-subtle)] align-middle text-[var(--text-primary)]">
                {c.median_minutes ? `${Math.round(c.median_minutes)} min` : '—'}
                <div className="text-[12px] text-[var(--text-secondary)]">{rhythmLabel(c.rhythm)}</div>
              </td>
              <td className="px-2 py-[9px] border-t border-[var(--border-subtle)] align-middle whitespace-nowrap text-[var(--text-primary)]">{lastLabel(c.latest_days, c.last_upload)}</td>
              <td className="px-2 py-[9px] border-t border-[var(--border-subtle)] align-middle" onClick={(e) => e.stopPropagation()}>
                <div className="flex items-center gap-0.5">
                  <a className={`${icon} hover:bg-[rgba(255,0,51,0.08)]`} style={{ color: '#ff0033' }} href={c.url} target="_blank" rel="noopener noreferrer" title="Open the YouTube channel">
                    <YouTubeIcon className="w-[17px] h-[17px]" />
                  </a>
                  {c.linkedin ? (
                    <a className={`${icon} hover:bg-[rgba(10,102,194,0.08)]`} style={{ color: '#0a66c2' }} href={c.linkedin} target="_blank" rel="noopener noreferrer" title={`Open ${c.linkedin.replace(/^https:\/\/(www\.)?/, '')}`}>
                      <LinkedInIcon className="w-4 h-4" />
                    </a>
                  ) : (
                    <span className={`${icon} text-[var(--text-muted)] opacity-40`} title="No LinkedIn found">
                      <LinkedInIcon className="w-4 h-4" />
                    </span>
                  )}
                  {c.website ? (
                    <a className={`${icon} hover:bg-[rgba(55,138,221,0.1)]`} style={{ color: '#1d5fa5' }} href={c.website} target="_blank" rel="noopener noreferrer" title={`Open ${c.website}`}>
                      <WebsiteIcon className="w-4 h-4" />
                    </a>
                  ) : (
                    <span className={`${icon} text-[var(--text-muted)] opacity-40`} title="No website found">
                      <WebsiteIcon className="w-4 h-4" />
                    </span>
                  )}
                  {c.email ? (
                    <button type="button" className={`${icon} cursor-pointer hover:bg-[rgba(29,158,117,0.1)]`} style={{ color: GREEN }} title={`${c.email} · click to copy`} onClick={() => onCopyEmail(c.email)}>
                      <SFIcon icon={sfEnvelope} className="w-4 h-4" />
                    </button>
                  ) : (
                    <span className={`${icon} text-[var(--text-muted)] opacity-50`} title="No email found">
                      <SFIcon icon={sfEnvelope} className="w-4 h-4" />
                    </span>
                  )}
                </div>
              </td>
              <td className="px-2 py-[9px] border-t border-[var(--border-subtle)] align-middle whitespace-nowrap text-[var(--text-primary)]">
                <span className="inline-block w-[30px] h-[5px] rounded-[3px] overflow-hidden mr-1.5 align-middle" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                  <span className="block h-full" style={{ width: `${Math.max(0, Math.min(100, c.score ?? 0))}%`, backgroundColor: '#378add' }} />
                </span>
                {c.score ?? 0}
              </td>
              <td className="px-2 py-[9px] border-t border-[var(--border-subtle)] align-middle" onClick={(e) => e.stopPropagation()}>
                {canAct && (
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      disabled={!!busy}
                      onClick={() => onAct([c.id], 'add')}
                      className="px-3 py-1 rounded-[8px] text-[12.5px] font-medium text-white cursor-pointer disabled:opacity-50 hover:brightness-95 active:scale-[0.97]"
                      style={{ backgroundColor: GREEN }}
                    >
                      {busy === `add:${c.id}` ? '…' : 'Add'}
                    </button>
                    <button
                      type="button"
                      disabled={!!busy}
                      onClick={() => onAct([c.id], 'skip')}
                      className="px-3 py-1 rounded-[8px] text-[12.5px] cursor-pointer disabled:opacity-50 text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] active:scale-[0.97]"
                      style={{ backgroundColor: 'var(--bg-subtle)' }}
                    >
                      Skip
                    </button>
                  </div>
                )}
                {lane === 'skipped' && (
                  <button
                    type="button"
                    disabled={!!busy}
                    onClick={() => onAct([c.id], 'restore')}
                    className="px-3 py-1 rounded-[8px] text-[12.5px] cursor-pointer disabled:opacity-50 text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]"
                    style={{ backgroundColor: 'var(--bg-subtle)' }}
                  >
                    Bring back
                  </button>
                )}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
