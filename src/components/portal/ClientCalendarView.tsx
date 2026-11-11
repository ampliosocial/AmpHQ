'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { ClientContentCalendarItem, ClientFileItem } from '@/types/portal';
import { driveFileId, driveThumbUrl, isDriveFolder, startDownloads } from '@/lib/driveLinks';
import DriveVideo from '@/components/portal/DriveVideo';
import { SFIcon, sfArrowDownToLine } from '@/components/icons';
import { PlatformIcon } from '@/components/icons/BrandIcons';

/**
 * What a client sees on Content Calendar: a month calendar of their posts.
 * Clicking a post opens a window with the video preview (played from Google
 * Drive), the thumbnails for long-form posts, copy buttons for the caption,
 * hashtags and links, and downloads. Read-only: no comments or approvals.
 */

type Asset = { key: string; label: string; kind: 'video' | 'image'; url: string; driveId: string };

interface PostAssets {
  vertical: boolean;
  video: Asset | null;
  thumbnails: Asset[];
  folderUrl: string;
}

const PLATFORM: Record<string, { label: string; color: string; bg: string }> = {
  youtube: { label: 'YouTube', color: '#d64541', bg: 'rgba(214,69,65,.1)' },
  instagram: { label: 'Instagram', color: '#c2457f', bg: 'rgba(194,69,127,.1)' },
  tiktok: { label: 'TikTok', color: '#2b2b2a', bg: 'rgba(43,43,42,.08)' },
  linkedin: { label: 'LinkedIn', color: '#2f6aa3', bg: 'rgba(47,106,163,.1)' },
  podcast: { label: 'Podcast', color: '#7a5bb0', bg: 'rgba(122,91,176,.1)' },
  x: { label: 'X', color: '#2b2b2a', bg: 'rgba(43,43,42,.08)' },
};
const platformMeta = (p: string) =>
  PLATFORM[(p || '').toLowerCase()] || { label: p || 'Post', color: '#5c5853', bg: 'rgba(92,88,83,.1)' };

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const dateKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const parseKey = (k: string) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};
const niceDate = (k: string) =>
  parseKey(k).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

/** Work out the video, thumbnails and folder for a post from its linked deliverable. */
function assetsFor(item: ClientContentCalendarItem, files: ClientFileItem[]): PostAssets {
  const vertical = /short|reel|tiktok/i.test(`${item.contentType} ${item.platform === 'tiktok' ? 'tiktok' : ''}`);
  const file = files.find((f) => f.id === item.fileId);
  const entries =
    file?.deliverables && file.deliverables.length > 0
      ? file.deliverables
      : [file?.fileUrl || file?.downloadUrl || item.downloadUrl]
          .filter(Boolean)
          .map((url, i) => ({ id: `u${i}`, type: '', url: url as string, fileType: file?.fileType }));

  let folderUrl = '';
  const videos: Asset[] = [];
  const images: Asset[] = [];
  entries.forEach((e, i) => {
    if (!e.url) return;
    if (isDriveFolder(e.url)) {
      folderUrl = folderUrl || e.url;
      return;
    }
    const isImage = e.fileType === 'image' || e.type === 'thumbnail';
    const asset: Asset = {
      key: `${e.id || i}`,
      label: '',
      kind: isImage ? 'image' : 'video',
      url: e.url,
      driveId: driveFileId(e.url),
    };
    (isImage ? images : videos).push(asset);
  });
  if (!folderUrl && isDriveFolder(file?.fileUrl)) folderUrl = file?.fileUrl || '';

  const video = videos[0] ? { ...videos[0], label: vertical ? 'Video (9:16)' : 'Video (16:9)' } : null;
  // Reels and shorts are just the video; long-form also gets Thumbnail A and B
  const thumbnails = vertical
    ? []
    : images.slice(0, 2).map((a, i) => ({ ...a, label: `Thumbnail ${i === 0 ? 'A' : 'B'}` }));
  return { vertical, video, thumbnails, folderUrl };
}

function CopyButton({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      disabled={!text}
      onClick={() => {
        if (!text) return;
        navigator.clipboard?.writeText(text).catch(() => {});
        setDone(true);
        setTimeout(() => setDone(false), 1400);
      }}
      className={`shrink-0 px-2.5 py-1 rounded-lg text-[11.5px] font-semibold border transition-[transform,background-color] duration-150 active:scale-[0.97] cursor-pointer disabled:opacity-40 disabled:cursor-default ${
        done
          ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-700'
          : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
      }`}
    >
      {done ? '✓ Copied' : label}
    </button>
  );
}

function Thumb({ asset, className = '', width = 320 }: { asset: Asset | null; className?: string; width?: number }) {
  const [failed, setFailed] = useState(false);
  if (!asset?.driveId || failed) {
    return <div className={`bg-gradient-to-br from-[#3a3a39] to-[#6b655d] ${className}`} aria-hidden />;
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={driveThumbUrl(asset.driveId, width)}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover bg-[var(--bg-subtle)] ${className}`}
    />
  );
}



/** Colours for each kind of thing a client copies, so they're easy to tell apart. */
const TONES = {
  title: { ink: '#2f5f8a', bg: 'rgba(47,95,138,.07)', line: 'rgba(47,95,138,.22)' },
  caption: { ink: '#2f7a52', bg: 'rgba(47,122,82,.07)', line: 'rgba(47,122,82,.22)' },
  tags: { ink: '#6a4fa3', bg: 'rgba(106,79,163,.07)', line: 'rgba(106,79,163,.22)' },
  links: { ink: '#2c7a7b', bg: 'rgba(44,122,123,.07)', line: 'rgba(44,122,123,.22)' },
  files: { ink: '#5c5853', bg: 'rgba(92,88,83,.05)', line: 'rgba(92,88,83,.16)' },
  note: { ink: '#8a5a22', bg: 'rgba(138,90,34,.08)', line: 'rgba(138,90,34,.24)' },
} as const;

function Section({
  tone,
  label,
  copy,
  hint,
  children,
}: {
  tone: keyof typeof TONES;
  label: string;
  copy?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  const c = TONES[tone];
  return (
    <section className="rounded-xl px-3 py-2.5" style={{ background: c.bg, boxShadow: `inset 3px 0 0 ${c.ink}, inset 0 0 0 1px ${c.line}` }}>
      <div className="flex items-center gap-2 mb-1.5">
        <span className="text-[11px] font-bold tracking-wider uppercase" style={{ color: c.ink }}>{label}</span>
        {hint && <span className="text-[11px] text-[var(--text-muted)] truncate hidden sm:inline">{hint}</span>}
        {copy !== undefined && <span className="ml-auto"><CopyButton text={copy} /></span>}
      </div>
      {children}
    </section>
  );
}

function PostWindow({  item,
  assets,
  onClose,
}: {
  item: ClientContentCalendarItem;
  assets: PostAssets;
  onClose: () => void;
}) {
  const all = useMemo(() => [assets.video, ...assets.thumbnails].filter(Boolean) as Asset[], [assets]);
  const [activeKey, setActiveKey] = useState(all[0]?.key || '');
  const [playing, setPlaying] = useState(false);
  const active = all.find((a) => a.key === activeKey) || all[0] || null;
  const meta = platformMeta(item.platform);
  const hashtags = (item.hashtags || []).join(' ');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const show = (key: string) => {
    setActiveKey(key);
    setPlaying(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6" role="dialog" aria-modal="true" aria-label={item.title}>
      <div className="absolute inset-0 bg-black/45 animate-in fade-in duration-150" onClick={onClose} />
      <div className="amp-modal relative w-full max-w-[1180px] max-h-[calc(100vh-24px)] flex flex-col rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden animate-in fade-in zoom-in-[0.97] duration-200">
        <div className="amp-modal-head flex items-center gap-3 px-4 py-3 border-b border-[var(--border-subtle)]">
          <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-[11.5px] font-semibold" style={{ color: meta.color, background: meta.bg }}>
            <PlatformIcon platform={item.platform} className="w-4 h-4" />
            {meta.label}
          </span>
          <h2 className="text-[15px] font-semibold text-[var(--text-primary)] truncate">{item.title}</h2>
          <span className="ml-auto text-xs text-[var(--text-muted)] whitespace-nowrap hidden sm:inline">
            {niceDate(item.publishDate)} · {item.publishTime || '18:00'}
          </span>
          <button type="button" onClick={onClose} aria-label="Close" className="ml-2 w-8 h-8 rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer">
            ✕
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1.65fr_1fr] overflow-y-auto">
          {/* Left: preview and downloads */}
          <div className="p-4 border-b lg:border-b-0 lg:border-r border-[var(--border-subtle)]">
            {active?.kind === 'video' && playing && active.driveId ? (
              <DriveVideo driveId={active.driveId} vertical={assets.vertical} title={`${item.title} – video`} />
            ) : (
            <div
              className={`relative rounded-xl overflow-hidden bg-[#111] mx-auto ${
                active?.kind === 'video' && assets.vertical ? 'aspect-[9/16] max-w-[300px]' : 'aspect-video w-full'
              }`}
            >
              {!active ? (
                <div className="absolute inset-0 grid place-items-center text-center text-xs text-white/70 px-6">
                  The files for this post will appear here once the team adds them.
                </div>
              ) : (
                <>
                  <Thumb asset={active} width={1280} className="absolute inset-0 w-full h-full" />
                  {active.kind === 'video' && (
                    <button
                      type="button"
                      onClick={() => (active.driveId ? setPlaying(true) : window.open(active.url, '_blank', 'noopener'))}
                      aria-label="Play video"
                      className="absolute inset-0 m-auto w-16 h-16 rounded-full bg-[#fffaf5]/95 text-[#323231] text-xl grid place-items-center shadow-lg transition-transform duration-150 hover:scale-105 active:scale-95 cursor-pointer"
                    >
                      ▶
                    </button>
                  )}
                </>
              )}
            </div>
            )}

            {all.length > 1 && (
              <div className="flex gap-2 mt-3 overflow-x-auto pb-1">
                {all.map((a) => (
                  <button
                    key={a.key}
                    type="button"
                    onClick={() => show(a.key)}
                    className={`shrink-0 w-[92px] rounded-lg border-2 p-0 text-left cursor-pointer ${
                      a.key === active?.key ? 'border-[var(--color-primary)]' : 'border-transparent'
                    }`}
                  >
                    <Thumb asset={a} className="w-full h-[52px] rounded-md" />
                    <span className="block text-[11px] text-[var(--text-secondary)] px-1 py-1 truncate">{a.label}</span>
                  </button>
                ))}
              </div>
            )}

            {(all.length > 1 || assets.folderUrl) && (
              <div className="mt-4 flex items-center gap-3 p-3 rounded-xl bg-[var(--color-primary)] text-[#fffaf5]">
                <div className="min-w-0">
                  <b className="block text-[13px]">Download everything for this post</b>
                  <span className="text-xs opacity-70">
                    {assets.folderUrl ? 'Opens the Drive folder: press Download there for a .zip' : `${all.length} files · video and thumbnails`}
                  </span>
                </div>
                {assets.folderUrl ? (
                  <a href={assets.folderUrl} target="_blank" rel="noopener noreferrer" className="ml-auto shrink-0 px-3 py-2 rounded-lg bg-[#fffaf5] text-[#323231] text-xs font-bold active:scale-[0.97] transition-transform">
                    <SFIcon icon={sfArrowDownToLine} className="w-3.5 h-3.5 mr-1 inline" />Download all
                  </a>
                ) : (
                  <button type="button" onClick={() => startDownloads(all.map((a) => a.url))} className="ml-auto shrink-0 px-3 py-2 rounded-lg bg-[#fffaf5] text-[#323231] text-xs font-bold active:scale-[0.97] transition-transform cursor-pointer">
                    <SFIcon icon={sfArrowDownToLine} className="w-3.5 h-3.5 mr-1 inline" />Download all
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Right: text to copy and individual files, colour-coded by kind */}
          <div className="p-4 flex flex-col gap-3">
            <Section tone="title" label="Video title" copy={item.videoTitle || ''} hint="Paste this as the title on the platform">
              {item.videoTitle ? (
                <p className="text-[14px] font-semibold leading-snug text-[var(--text-primary)]">{item.videoTitle}</p>
              ) : (
                <p className="text-[13px] text-[var(--text-muted)]">No title added for this post.</p>
              )}
            </Section>

            <Section tone="caption" label="Caption" copy={item.caption || ''}>
              <p className="text-[13px] leading-relaxed whitespace-pre-line text-[var(--text-primary)]">
                {item.caption || <span className="text-[var(--text-muted)]">No caption for this post.</span>}
              </p>
            </Section>

            {hashtags && (
              <Section tone="tags" label="Hashtags" copy={hashtags}>
                <div className="flex flex-wrap gap-1.5">
                  {(item.hashtags || []).map((h) => (
                    <span key={h} className="px-2 py-0.5 rounded-md bg-[var(--bg-surface)] text-xs font-medium" style={{ color: TONES.tags.ink }}>{h}</span>
                  ))}
                </div>
              </Section>
            )}

            {(all.length > 0 || assets.folderUrl) && (
              <Section tone="links" label="Links">
                <div className="flex flex-col gap-1.5">
                  {[...(assets.folderUrl ? [{ key: 'folder', label: 'Drive folder', url: assets.folderUrl }] : []), ...all.map((a) => ({ key: a.key, label: a.label, url: a.url }))].map((l) => (
                    <div key={l.key} className="flex items-center gap-2 rounded-lg bg-[var(--bg-surface)] px-2.5 py-1.5">
                      <b className="text-xs shrink-0">{l.label}</b>
                      <span className="flex-1 min-w-0 truncate text-xs text-[var(--text-secondary)]">{l.url}</span>
                      <CopyButton text={l.url} />
                    </div>
                  ))}
                </div>
              </Section>
            )}

            {all.length > 0 && (
              <Section tone="files" label="Files">
                <div className="flex flex-col">
                  {all.map((a) => (
                    <div key={a.key} className="flex items-center gap-2.5 py-1.5 border-t first:border-t-0 border-[var(--border-subtle)]">
                      <Thumb asset={a} className="w-12 h-8 rounded-md shrink-0" />
                      <b className="flex-1 min-w-0 truncate text-[12.5px]">{a.label}</b>
                      <button
                        type="button"
                        onClick={() => startDownloads([a.url])}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11.5px] font-semibold bg-[var(--color-primary)] text-[#fffaf5] active:scale-[0.97] transition-transform cursor-pointer"
                      >
                        <SFIcon icon={sfArrowDownToLine} className="w-3.5 h-3.5" />
                        Download
                      </button>
                    </div>
                  ))}
                </div>
              </Section>
            )}

            {item.instructions && (
              <Section tone="note" label="Note from Amplio">
                <p className="text-[13px] leading-relaxed whitespace-pre-line">{item.instructions}</p>
              </Section>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ClientCalendarView({
  items,
  files,
}: {
  items: ClientContentCalendarItem[];
  files: ClientFileItem[];
}) {
  const { today, weekEnd } = useMemo(() => {
    const now = new Date();
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 6);
    return { today: dateKey(now), weekEnd: dateKey(end) };
  }, []);
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [view, setView] = useState<'month' | 'list'>('month');
  const [openId, setOpenId] = useState<string | null>(null);

  const withAssets = useMemo(
    () =>
      [...items]
        .sort((a, b) => `${a.publishDate} ${a.publishTime}`.localeCompare(`${b.publishDate} ${b.publishTime}`))
        .map((item) => ({ item, assets: assetsFor(item, files) })),
    [items, files]
  );

  const byDay = useMemo(() => {
    const m = new Map<string, typeof withAssets>();
    withAssets.forEach((p) => m.set(p.item.publishDate, [...(m.get(p.item.publishDate) || []), p]));
    return m;
  }, [withAssets]);

  const monthPrefix = dateKey(month).slice(0, 7);
  const inMonth = withAssets.filter((p) => p.item.publishDate.startsWith(monthPrefix));
  const upcoming = withAssets.filter((p) => p.item.publishDate >= today);
  const thisWeek = upcoming.filter((p) => p.item.publishDate <= weekEnd);
  const ready = withAssets.filter((p) => p.assets.video || p.assets.thumbnails.length).length;
  const next = upcoming[0];

  const cells = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const start = new Date(first);
    start.setDate(1 - first.getDay());
    const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const total = Math.ceil((first.getDay() + days) / 7) * 7;
    return Array.from({ length: total }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [month]);

  const open = withAssets.find((p) => p.item.id === openId) || null;
  const close = useCallback(() => setOpenId(null), []);
  const shift = (n: number) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + n, 1));

  const chip = (p: (typeof withAssets)[number]) => {
    const meta = platformMeta(p.item.platform);
    const preview = p.assets.thumbnails[0] || p.assets.video;
    return (
      <button
        key={p.item.id}
        type="button"
        onClick={() => setOpenId(p.item.id)}
        className="w-full flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 text-left transition-[box-shadow,transform] duration-150 hover:shadow-md active:scale-[0.98] cursor-pointer"
        style={{ boxShadow: `inset 3px 0 0 ${meta.color}` }}
      >
        <Thumb asset={preview} className="w-8 h-6 rounded shrink-0 ml-1" width={160} />
        <span className="min-w-0 leading-tight">
          <b className="block text-[11px] font-semibold truncate text-[var(--text-primary)]">{p.item.title}</b>
          <span className="flex items-center gap-1 text-[10.5px] text-[var(--text-muted)] truncate">
            <PlatformIcon platform={p.item.platform} className="w-3 h-3" />
            {p.item.publishTime || '18:00'}
          </span>
        </span>
      </button>
    );
  };

  return (
    <div className="w-full space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {[
          [String(inMonth.length), `posts in ${month.toLocaleDateString('en-GB', { month: 'long' })}`],
          [String(thisWeek.length), 'this week'],
          [String(ready), 'ready to download'],
          [
            next ? parseKey(next.item.publishDate).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' }) : '—',
            next ? `next post · ${platformMeta(next.item.platform).label} ${next.item.publishTime || ''}` : 'no upcoming posts',
          ],
        ].map(([n, l]) => (
          <div key={l} className="rounded-xl border border-[var(--border-subtle)] px-3 py-2.5">
            <b className="block text-lg font-semibold tracking-tight text-[var(--text-primary)]">{n}</b>
            <span className="text-xs text-[var(--text-muted)]">{l}</span>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => setMonth(new Date(new Date().getFullYear(), new Date().getMonth(), 1))} className="px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] text-xs font-medium hover:bg-[var(--bg-subtle)] cursor-pointer">Today</button>
        <button type="button" onClick={() => shift(-1)} aria-label="Previous month" className="w-8 h-8 rounded-lg border border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)] cursor-pointer">‹</button>
        <b className="text-sm min-w-[120px] text-center">{month.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</b>
        <button type="button" onClick={() => shift(1)} aria-label="Next month" className="w-8 h-8 rounded-lg border border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)] cursor-pointer">›</button>
        <div className="flex bg-[var(--bg-subtle)] rounded-lg p-0.5 ml-1">
          {(['month', 'list'] as const).map((v) => (
            <button key={v} type="button" onClick={() => setView(v)} className={`px-3 py-1 rounded-md text-xs font-medium capitalize cursor-pointer ${view === v ? 'bg-[var(--bg-surface)] shadow-xs text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'}`}>
              {v}
            </button>
          ))}
        </div>
        <div className="ml-auto hidden md:flex gap-3 text-xs text-[var(--text-secondary)]">
          {['youtube', 'instagram', 'tiktok', 'linkedin', 'podcast'].map((p) => (
            <span key={p} className="inline-flex items-center gap-1.5">
              <PlatformIcon platform={p} className="w-3.5 h-3.5" />
              {PLATFORM[p].label}
            </span>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_270px] gap-4">
        {view === 'month' ? (
          <div className="rounded-2xl border border-[var(--border-subtle)] overflow-hidden">
            <div className="grid grid-cols-7 bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)]">
              {WEEKDAYS.map((d) => (
                <div key={d} className="py-2 text-center text-[11px] font-semibold text-[var(--text-muted)]">{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {cells.map((d, i) => {
                const k = dateKey(d);
                const out = d.getMonth() !== month.getMonth();
                const posts = byDay.get(k) || [];
                return (
                  <div
                    key={k}
                    className={`min-h-[104px] p-1.5 flex flex-col gap-1 border-b border-[var(--border-subtle)] ${(i + 1) % 7 ? 'border-r' : ''} ${out ? 'bg-[var(--bg-subtle)]/40' : ''}`}
                  >
                    <span
                      className={`text-[11.5px] font-medium self-start ${
                        k === today ? 'px-1.5 rounded-md bg-[var(--color-primary)] text-[#fffaf5]' : out ? 'text-[var(--text-muted)]/50' : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      {d.getDate()}
                    </span>
                    {posts.map(chip)}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            {inMonth.length === 0 && (
              <div className="rounded-2xl border border-[var(--border-subtle)] p-8 text-center text-sm text-[var(--text-muted)]">No posts this month.</div>
            )}
            {inMonth.map((p) => (
              <button
                key={p.item.id}
                type="button"
                onClick={() => setOpenId(p.item.id)}
                className="w-full grid grid-cols-[64px_1fr_auto] items-center gap-3 p-2.5 rounded-xl border border-[var(--border-subtle)] text-left hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                <Thumb asset={p.assets.thumbnails[0] || p.assets.video} className="w-16 h-10 rounded-lg" width={200} />
                <span className="min-w-0">
                  <b className="block text-[13px] truncate">{p.item.title}</b>
                  <span className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]"><PlatformIcon platform={p.item.platform} className="w-3.5 h-3.5" />{platformMeta(p.item.platform).label} · {p.item.contentType}</span>
                </span>
                <span className="text-xs text-[var(--text-secondary)] whitespace-nowrap">{niceDate(p.item.publishDate)} · {p.item.publishTime || '18:00'}</span>
              </button>
            ))}
          </div>
        )}

        <div className="rounded-2xl border border-[var(--border-subtle)] p-3 self-start">
          <h3 className="text-[13px] font-semibold mb-1">Coming up</h3>
          {upcoming.length === 0 && <p className="text-xs text-[var(--text-muted)] py-3">Nothing scheduled yet.</p>}
          {upcoming.slice(0, 6).map((p) => {
            const d = parseKey(p.item.publishDate);
            return (
              <button key={p.item.id} type="button" onClick={() => setOpenId(p.item.id)} className="w-full flex items-center gap-2.5 py-2 border-t first:border-t-0 border-[var(--border-subtle)] text-left cursor-pointer group">
                <span className="w-10 shrink-0 text-center rounded-lg border border-[var(--border-subtle)] py-0.5">
                  <b className="block text-sm leading-tight">{d.getDate()}</b>
                  <span className="text-[10px] uppercase text-[var(--text-muted)]">{WEEKDAYS[d.getDay()]}</span>
                </span>
                <span className="min-w-0">
                  <b className="block text-[12.5px] truncate group-hover:underline">{p.item.title}</b>
                  <span className="flex items-center gap-1.5 text-[11.5px] text-[var(--text-muted)]"><PlatformIcon platform={p.item.platform} className="w-3.5 h-3.5" />{platformMeta(p.item.platform).label} · {p.item.publishTime || '18:00'}</span>
                </span>
              </button>
            );
          })}
          <p className="mt-2 text-[11.5px] leading-relaxed text-[var(--text-muted)] bg-[var(--bg-subtle)] rounded-lg px-2.5 py-2">
            Click a post for the video, caption, hashtags, links and downloads.
          </p>
        </div>
      </div>

      {open && <PostWindow key={open.item.id} item={open.item} assets={open.assets} onClose={close} />}
    </div>
  );
}
