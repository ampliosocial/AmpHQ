'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import type { ClientPortalContextData } from '@/actions/portal';
import type { ClientFileItem } from '@/types/portal';
import { PlatformIcon, PLATFORM_BRAND } from '@/components/icons/BrandIcons';

/**
 * Overview for a client's workspace (team) and the client's own portal.
 * Built around what the portal does today: the posting calendar and the
 * deliverables ready to download. No reviews or approvals.
 */
interface ClientOverviewViewProps {
  data: ClientPortalContextData;
  basePath?: string;
  /** Client login (no "Schedule a post" shortcut). */
  clientMode?: boolean;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const dateKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const parseKey = (k: string) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};
const platformLabel = (p: string) => PLATFORM_BRAND[(p || '').toLowerCase()]?.label || p || 'Post';

/** Which contracted service a deliverable counts towards. */
function serviceOf(f: ClientFileItem): 'podcast' | 'long_form' | 'short_form' | 'thumbnails' | null {
  const c = `${f.category} ${f.deliverables?.[0]?.type || ''}`.toLowerCase();
  if (/thumb/.test(c)) return 'thumbnails';
  if (/short|reel|tiktok/.test(c)) return 'short_form';
  if (/long/.test(c)) return 'long_form';
  if (/podcast/.test(c)) return 'podcast';
  return null;
}

const SERVICES = [
  { key: 'podcast', label: 'Podcasts' },
  { key: 'long_form', label: 'Long-form videos' },
  { key: 'short_form', label: 'Short-form videos' },
  { key: 'thumbnails', label: 'Thumbnails' },
] as const;

const card = 'rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]';
const label = 'text-[11px] font-semibold tracking-wider uppercase text-[var(--text-muted)]';

export default function ClientOverviewView({ data, basePath = '/portal', clientMode = false }: ClientOverviewViewProps) {
  const calendarHref = `${basePath}/content-calendar`;
  const filesHref = `${basePath}/files`;

  const { today, weekEnd, monthPrefix, monthName } = useMemo(() => {
    const now = new Date();
    return {
      today: dateKey(now),
      weekEnd: dateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 6)),
      monthPrefix: dateKey(now).slice(0, 7),
      monthName: now.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }),
    };
  }, []);

  const posts = useMemo(
    () =>
      [...(data.contentCalendar || [])].sort((a, b) =>
        `${a.publishDate} ${a.publishTime || ''}`.localeCompare(`${b.publishDate} ${b.publishTime || ''}`)
      ),
    [data.contentCalendar]
  );
  const upcoming = posts.filter((p) => p.publishDate >= today);
  const thisMonth = posts.filter((p) => p.publishDate.startsWith(monthPrefix));
  const thisWeek = upcoming.filter((p) => p.publishDate <= weekEnd);
  const next = upcoming[0];

  const files = useMemo(() => data.files || [], [data.files]);
  const services = data.clientProfile.services;
  const delivered = useMemo(() => {
    const n = { podcast: 0, long_form: 0, short_form: 0, thumbnails: 0 };
    files.forEach((f) => {
      const s = serviceOf(f);
      if (s) n[s] += 1;
    });
    return n;
  }, [files]);
  const contracted = SERVICES.filter((s) => (services?.[s.key] || 0) > 0);

  const stats: { value: React.ReactNode; text: string }[] = [
    { value: thisMonth.length, text: `posts in ${monthName.split(' ')[0]}` },
    { value: thisWeek.length, text: 'posts this week' },
    { value: files.length, text: files.length === 1 ? 'deliverable ready' : 'deliverables ready' },
    {
      value: next ? (
        <span className="inline-flex items-center gap-1.5">
          <PlatformIcon platform={next.platform} className="w-4 h-4" />
          {parseKey(next.publishDate).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}
        </span>
      ) : (
        '—'
      ),
      text: next ? `next post · ${next.publishTime || '18:00'}` : 'no upcoming posts',
    },
  ];

  return (
    <div className="w-full space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center gap-2.5 pb-3 border-b border-[var(--border-subtle)]">
        <span className="font-bold text-base tracking-tight text-[var(--text-primary)]">{data.companyName}</span>
        <span className="text-xs px-2.5 py-0.5 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-[var(--text-secondary)]">
          {monthName}
        </span>
        {data.clientProfile.package_amount && data.clientProfile.package_amount !== 'Custom Package' && (
          <span className="ml-auto text-xs text-[var(--text-secondary)]">
            Plan <b className="text-[var(--text-primary)]">{data.clientProfile.package_amount}</b>
          </span>
        )}
      </div>

      {/* Numbers at a glance */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {stats.map((s) => (
          <div key={s.text} className={`${card} px-4 py-3`}>
            <div className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">{s.value}</div>
            <div className="text-xs text-[var(--text-muted)] mt-0.5">{s.text}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1.4fr_1fr] gap-5 items-start">
        {/* Coming up */}
        <section className={`${card} p-4`}>
          <div className="flex items-center mb-2">
            <span className={label}>Coming up</span>
            <Link href={calendarHref} className="ml-auto text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
              Open calendar ›
            </Link>
          </div>
          {upcoming.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm text-[var(--text-secondary)]">Nothing scheduled yet.</p>
              {!clientMode && (
                <Link href={calendarHref} className="inline-block mt-3 px-3 py-1.5 rounded-lg bg-[var(--color-primary)] text-[#fffaf5] text-xs font-semibold">
                  Schedule a post
                </Link>
              )}
            </div>
          ) : (
            upcoming.slice(0, 6).map((p) => {
              const d = parseKey(p.publishDate);
              return (
                <Link
                  key={p.id}
                  href={calendarHref}
                  className="flex items-center gap-3 py-2.5 border-t first:border-t-0 border-[var(--border-subtle)] group"
                >
                  <span className="w-11 shrink-0 text-center rounded-lg border border-[var(--border-subtle)] py-1">
                    <b className="block text-sm leading-tight text-[var(--text-primary)]">{d.getDate()}</b>
                    <span className="text-[10px] uppercase text-[var(--text-muted)]">{WEEKDAYS[d.getDay()]}</span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <b className="block text-[13px] font-semibold truncate text-[var(--text-primary)] group-hover:underline">
                      {p.videoTitle || p.title}
                    </b>
                    <span className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                      <PlatformIcon platform={p.platform} className="w-3.5 h-3.5" />
                      {platformLabel(p.platform)} · {p.publishTime || '18:00'} · {p.contentType}
                    </span>
                  </span>
                </Link>
              );
            })
          )}
        </section>

        <div className="space-y-5">
          {/* Delivered against the plan */}
          {contracted.length > 0 && (
            <section className={`${card} p-4`}>
              <span className={`${label} block mb-3`}>Delivered so far</span>
              <div className="space-y-3">
                {contracted.map((s) => {
                  const total = services[s.key];
                  const done = Math.min(delivered[s.key], total);
                  return (
                    <div key={s.key}>
                      <div className="flex items-baseline text-[13px]">
                        <span className="text-[var(--text-primary)]">{s.label}</span>
                        <span className="ml-auto text-xs text-[var(--text-muted)]">
                          <b className="text-[var(--text-primary)]">{delivered[s.key]}</b> of {total}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                        <div className="h-full rounded-full bg-[var(--color-primary)]" style={{ width: `${(done / total) * 100}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Latest deliverables */}
          <section className={`${card} p-4`}>
            <div className="flex items-center mb-2">
              <span className={label}>Latest deliverables</span>
              <Link href={filesHref} className="ml-auto text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                {clientMode ? 'All downloads ›' : 'All files ›'}
              </Link>
            </div>
            {files.length === 0 ? (
              <p className="py-6 text-center text-sm text-[var(--text-secondary)]">No deliverables yet.</p>
            ) : (
              files.slice(0, 4).map((f) => (
                <Link
                  key={f.id}
                  href={`${filesHref}?fileId=${encodeURIComponent(f.id)}`}
                  className="flex items-center gap-3 py-2.5 border-t first:border-t-0 border-[var(--border-subtle)] group"
                >
                  <span className="min-w-0 flex-1">
                    <b className="block text-[13px] font-semibold truncate text-[var(--text-primary)] group-hover:underline">{f.name}</b>
                    <span className="text-xs text-[var(--text-muted)]">
                      {f.category}
                      {f.deliverables && f.deliverables.length > 1 ? ` · ${f.deliverables.length} files` : ''}
                    </span>
                  </span>
                  <span className="text-xs font-semibold text-[var(--text-secondary)] shrink-0">Open ›</span>
                </Link>
              ))
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
