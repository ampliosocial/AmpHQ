'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  SFIcon,
  sfBolt,
  sfChevronDown,
  sfChevronUp,
  sfXmark,
  sfArrowClockwise,
  sfCheckmarkCircleFill,
  sfXmarkCircleFill,
  sfArrowUpRight,
} from '@/components/icons';
import { YT_TIER_OPTIONS } from '@/lib/constants';

export interface ClassifyProgressItem {
  guestId: string;
  company: string;
  youtubeUrl: string;
  status: 'pending' | 'processing' | 'success' | 'error';
  stepDetail?: string;
  tier?: 'A' | 'B' | 'C' | 'Other';
  verdict?: string;
  error?: string;
}

interface ClassifyProgressModalProps {
  isOpen: boolean;
  total: number;
  completed: number;
  items: ClassifyProgressItem[];
  stats: {
    tierA: number;
    tierB: number;
    tierC: number;
    failed: number;
  };
  isProcessing: boolean;
  onCancel: () => void;
  onClose: () => void;
}

/** Same tier colours as the Classification column in the table. */
const TIER_STYLE: Record<string, { label: string; color: string; bg: string }> = Object.fromEntries(
  YT_TIER_OPTIONS.filter((t) => ['A', 'B', 'C'].includes(t.value)).map((t) => [
    t.value,
    { label: t.label, color: t.color as string, bg: t.bg as string },
  ])
);
const OTHER_STYLE = { label: 'Other', color: '#78716c', bg: 'rgba(168, 162, 158, 0.14)' };
const ERROR_COLOR = '#b4412f';
const ERROR_BG = 'rgba(180, 65, 47, 0.08)';

const safeUrl = (raw?: string) => {
  const clean = (raw || '').trim();
  if (!clean) return '';
  return /^https?:\/\//i.test(clean) ? clean : `https://${clean}`;
};

/** "https://www.youtube.com/@acme/videos" -> "@acme" so links stay short. */
const shortChannel = (raw?: string) => {
  const url = safeUrl(raw);
  if (!url) return '';
  try {
    const u = new URL(url);
    const path = u.pathname.replace(/\/(videos|shorts|streams|featured|about)\/?$/i, '').replace(/\/$/, '');
    // Raw channel IDs (channel/UC…) mean nothing to read
    if (/^\/channel\//i.test(path)) return 'YouTube channel';
    return path.replace(/^\//, '') || u.hostname.replace(/^www\./, '');
  } catch {
    return raw || '';
  }
};

const nf = new Intl.NumberFormat('en-US');

export default function ClassifyProgressModal({
  isOpen,
  total,
  completed,
  items,
  stats,
  isProcessing,
  onCancel,
  onClose,
}: ClassifyProgressModalProps) {
  const [isMinimized, setIsMinimized] = useState(false);

  // Lock background scroll when full modal is visible
  useEffect(() => {
    if (isOpen && !isMinimized) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [isOpen, isMinimized]);

  // When most failures share one cause (quota, a bad key), say it once, in full
  const commonError = useMemo(() => {
    const counts = new Map<string, number>();
    for (const it of items) if (it.status === 'error' && it.error) counts.set(it.error, (counts.get(it.error) || 0) + 1);
    let best: { message: string; count: number } | null = null;
    for (const [message, count] of counts) if (!best || count > best.count) best = { message, count };
    return best && best.count >= 2 ? best : null;
  }, [items]);

  if (!isOpen) return null;

  const exact = total > 0 ? (completed / total) * 100 : 0;
  // Show one decimal under 10% so a long run never sits at "1%" while it is moving
  const percentLabel = exact > 0 && exact < 10 ? exact.toFixed(1) : String(Math.round(exact));
  const remaining = Math.max(0, total - completed);
  const currentItem = items.find((i) => i.status === 'processing');
  const stopped = !isProcessing && completed < total;
  const succeeded = stats.tierA + stats.tierB + stats.tierC;

  const subtitle = isProcessing
    ? `Checking ${nf.format(completed + 1 > total ? total : completed + 1)} of ${nf.format(total)} channels`
    : stopped
      ? `Stopped after ${nf.format(completed)} of ${nf.format(total)} channels`
      : `Finished ${nf.format(total)} channel${total === 1 ? '' : 's'}`;

  /* ── Minimized: a small toast in the corner ─────────────────────────────── */
  if (isMinimized) {
    return (
      <div
        className="fixed bottom-5 right-5 z-[99999] w-80 overflow-hidden rounded-[16px] pointer-events-auto animate-morph-toast"
        style={{ backgroundColor: 'var(--bg-surface)', boxShadow: 'var(--shadow-card-hover, var(--shadow-md))' }}
      >
        <div className="flex items-center gap-3 p-3">
          <div
            className="flex h-8 w-8 flex-none items-center justify-center rounded-[10px]"
            style={{ backgroundColor: 'var(--btn-primary-bg, var(--color-primary))', color: 'var(--color-button-text)' }}
          >
            <SFIcon icon={isProcessing ? sfArrowClockwise : sfBolt} className={`h-4 w-4 ${isProcessing ? 'animate-spin' : ''}`} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2">
              <span className="truncate text-[12.5px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                {isProcessing ? 'Classifying channels' : stopped ? 'Classification stopped' : 'Classification done'}
              </span>
              <span className="flex-none text-[11px] font-medium tabular-nums" style={{ color: 'var(--text-muted)' }}>
                {nf.format(completed)}/{nf.format(total)}
              </span>
            </div>
            <p className="mt-0.5 truncate text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {isProcessing && currentItem ? currentItem.company : `${succeeded} classified · ${stats.failed} failed`}
            </p>
          </div>
          <div className="flex flex-none items-center">
            <IconButton title="Expand" onClick={() => setIsMinimized(false)} icon={sfChevronUp} />
            {!isProcessing && <IconButton title="Close" onClick={onClose} icon={sfXmark} />}
          </div>
        </div>
        <div className="h-1 w-full" style={{ backgroundColor: 'var(--bg-subtle)' }}>
          <div
            className="h-full transition-[width] duration-500 ease-out"
            style={{ width: `${exact}%`, backgroundColor: 'var(--btn-primary-bg, var(--color-primary))' }}
          />
        </div>
      </div>
    );
  }

  /* ── Full modal ─────────────────────────────────────────────────────────── */
  const tiles = [
    { key: 'A', label: 'Tier A', hint: 'Podcast', value: stats.tierA, color: TIER_STYLE.A?.color },
    { key: 'B', label: 'Tier B', hint: 'Long form', value: stats.tierB, color: TIER_STYLE.B?.color },
    { key: 'C', label: 'Tier C', hint: 'Others', value: stats.tierC, color: TIER_STYLE.C?.color },
    { key: 'E', label: 'Failed', hint: 'Not classified', value: stats.failed, color: ERROR_COLOR },
  ];

  return (
    <div className="amp-modal-scrim pointer-events-auto fixed inset-0 z-[99999] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Channel classifier"
        className="amp-modal flex max-h-[85vh] w-full max-w-[560px] flex-col overflow-hidden animate-morph-modal"
        style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)' }}
      >
        {/* Header */}
        <div className="amp-modal-head flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 flex-none items-center justify-center">
              <SFIcon icon={sfBolt} className="h-[18px] w-[18px]" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate" style={{ color: 'var(--text-primary)' }}>
                Channel classifier
              </h2>
              <p className="truncate" style={{ color: 'var(--text-muted)' }}>
                {subtitle}
              </p>
            </div>
          </div>
          <div className="flex flex-none items-center gap-0.5">
            <IconButton title="Minimize" onClick={() => setIsMinimized(true)} icon={sfChevronDown} />
            {!isProcessing && <IconButton title="Close" onClick={onClose} icon={sfXmark} />}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          {/* Progress */}
          <section>
            <div className="flex items-end justify-between gap-3">
              <div className="flex items-baseline gap-1.5 tabular-nums">
                <span className="text-[26px] font-semibold leading-none tracking-[-0.02em]" style={{ color: 'var(--text-primary)' }}>
                  {nf.format(completed)}
                </span>
                <span className="text-[13px] font-medium" style={{ color: 'var(--text-muted)' }}>
                  / {nf.format(total)} channels
                </span>
              </div>
              <div className="text-right text-[12px] tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                  {percentLabel}%
                </span>
                {remaining > 0 && <span style={{ color: 'var(--text-muted)' }}> · {nf.format(remaining)} left</span>}
              </div>
            </div>
            {/* One bar, split by outcome, so the colours match the tiles below */}
            <div
              className="mt-3 flex h-2 w-full overflow-hidden rounded-full"
              style={{ backgroundColor: 'var(--bg-subtle)' }}
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={total}
              aria-valuenow={completed}
            >
              {tiles.map((t) =>
                t.value > 0 && total > 0 ? (
                  <div
                    key={t.key}
                    className="h-full transition-[width] duration-500 ease-out"
                    style={{ width: `${(t.value / total) * 100}%`, backgroundColor: t.color }}
                  />
                ) : null
              )}
            </div>
          </section>

          {/* Outcome tiles */}
          <section className="grid grid-cols-4 gap-2">
            {tiles.map((t) => (
              <div
                key={t.key}
                className="rounded-[12px] px-3 py-2.5"
                style={{ backgroundColor: 'var(--bg-surface)', boxShadow: 'var(--shadow-card, var(--shadow-sm))' }}
              >
                <div className="flex items-center gap-1.5">
                  <span className="h-2 w-2 flex-none rounded-full" style={{ backgroundColor: t.color }} />
                  <span className="truncate text-[11.5px] font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    {t.label}
                  </span>
                </div>
                <div
                  className="mt-1.5 text-[20px] font-semibold leading-none tabular-nums"
                  style={{ color: t.key === 'E' && t.value > 0 ? ERROR_COLOR : 'var(--text-primary)' }}
                >
                  {nf.format(t.value)}
                </div>
                <div className="mt-1 truncate text-[10.5px]" style={{ color: 'var(--text-muted)' }}>
                  {t.hint}
                </div>
              </div>
            ))}
          </section>

          {/* The shared reason for the failures, in full */}
          {commonError && (
            <div
              className="flex items-start gap-2.5 rounded-[12px] px-3.5 py-3 text-[12px] leading-relaxed"
              style={{ backgroundColor: ERROR_BG, color: 'var(--text-primary)' }}
              role="alert"
            >
              <SFIcon icon={sfXmarkCircleFill} className="mt-[2px] h-4 w-4 flex-none" style={{ color: ERROR_COLOR }} />
              <div className="min-w-0">
                <div className="font-semibold" style={{ color: ERROR_COLOR }}>
                  {commonError.count === stats.failed ? `All ${commonError.count} failures` : `${commonError.count} failures`} have the same cause
                </div>
                <p className="mt-0.5 break-words" style={{ color: 'var(--text-secondary)' }}>
                  {commonError.message}
                </p>
              </div>
            </div>
          )}

          {/* Now checking */}
          {isProcessing && currentItem && (
            <div
              className="flex items-center gap-3 rounded-[12px] px-3.5 py-3"
              style={{ backgroundColor: 'var(--bg-subtle)' }}
            >
              <SFIcon icon={sfArrowClockwise} className="h-4 w-4 flex-none animate-spin" style={{ color: 'var(--text-secondary)' }} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="truncate text-[12.5px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                    {currentItem.company}
                  </span>
                  <ChannelLink url={currentItem.youtubeUrl} />
                </div>
                <p className="mt-0.5 truncate text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  {currentItem.stepDetail || 'Reading channel details and recent uploads…'}
                </p>
              </div>
            </div>
          )}

          {/* Queue */}
          <section>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.06em]" style={{ color: 'var(--text-muted)' }}>
                Channels
              </h3>
              <span className="text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                {nf.format(items.length)}
              </span>
            </div>
            <ul
              className="max-h-64 divide-y overflow-y-auto rounded-[12px]"
              style={{ boxShadow: 'var(--shadow-card, var(--shadow-sm))', borderColor: 'var(--border-subtle)' }}
            >
              {items.map((item) => (
                <QueueRow key={item.guestId} item={item} />
              ))}
            </ul>
          </section>
        </div>

        {/* Footer */}
        <div
          className="flex items-center justify-between gap-3 border-t px-5 py-3.5"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <p className="min-w-0 truncate text-[11.5px]" style={{ color: 'var(--text-muted)' }}>
            {isProcessing ? 'You can minimize this and keep working.' : `${nf.format(succeeded)} classified · ${nf.format(stats.failed)} failed`}
          </p>
          {isProcessing ? (
            <button
              type="button"
              onClick={onCancel}
              className="h-8 flex-none cursor-pointer rounded-full px-4 text-[12.5px] font-semibold transition-colors"
              style={{
                backgroundColor: 'var(--btn-secondary-bg, transparent)',
                border: '1px solid var(--btn-secondary-border, var(--border-subtle))',
                color: 'var(--btn-secondary-text, var(--text-primary))',
              }}
            >
              Stop
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="h-8 flex-none cursor-pointer rounded-full px-5 text-[12.5px] font-semibold transition-opacity hover:opacity-90"
              style={{ backgroundColor: 'var(--btn-primary-bg, var(--color-primary))', color: 'var(--color-button-text)' }}
            >
              Done
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function IconButton({ title, onClick, icon }: { title: string; onClick: () => void; icon: typeof sfXmark }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={title}
      className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-[var(--bg-surface-hover)]"
      style={{ color: 'var(--text-muted)' }}
    >
      <SFIcon icon={icon} className="h-3.5 w-3.5" />
    </button>
  );
}

/** The channel handle as a quiet link, e.g. "@acme ↗". */
function ChannelLink({ url }: { url: string }) {
  const href = safeUrl(url);
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      title="Open the channel on YouTube"
      className="inline-flex min-w-0 max-w-[45%] flex-none items-center gap-0.5 text-[11px] font-medium hover:underline"
      style={{ color: 'var(--text-muted)' }}
      onClick={(e) => e.stopPropagation()}
    >
      <span className="truncate">{shortChannel(url)}</span>
      <SFIcon icon={sfArrowUpRight} className="h-2.5 w-2.5 flex-none" />
    </a>
  );
}

function QueueRow({ item }: { item: ClassifyProgressItem }) {
  const tier = item.tier ? TIER_STYLE[item.tier] || OTHER_STYLE : OTHER_STYLE;
  return (
    <li className="flex items-start gap-2.5 px-3 py-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
      <span className="mt-[1px] flex h-4 w-4 flex-none items-center justify-center">
        {item.status === 'processing' && (
          <SFIcon icon={sfArrowClockwise} className="h-3.5 w-3.5 animate-spin" style={{ color: 'var(--text-secondary)' }} />
        )}
        {item.status === 'success' && <SFIcon icon={sfCheckmarkCircleFill} className="h-4 w-4" style={{ color: tier.color }} />}
        {item.status === 'error' && <SFIcon icon={sfXmarkCircleFill} className="h-4 w-4" style={{ color: ERROR_COLOR }} />}
        {item.status === 'pending' && (
          <span className="h-3 w-3 rounded-full border border-dashed" style={{ borderColor: 'var(--text-muted)' }} />
        )}
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="truncate text-[12.5px] font-medium"
            style={{ color: item.status === 'pending' ? 'var(--text-secondary)' : 'var(--text-primary)' }}
            title={item.company}
          >
            {item.company}
          </span>
          <ChannelLink url={item.youtubeUrl} />
        </div>
        {item.status === 'error' && (
          // Full reason, wrapped: never cut off
          <p className="mt-0.5 break-words text-[11px] leading-snug" style={{ color: ERROR_COLOR }}>
            {item.error || 'Could not classify this channel.'}
          </p>
        )}
      </div>

      <span className="mt-[1px] flex-none">
        {item.status === 'success' && (
          <span
            className="inline-flex h-5 items-center rounded-full px-2 text-[10.5px] font-semibold"
            style={{ color: tier.color, backgroundColor: tier.bg }}
          >
            {item.tier && item.tier !== 'Other' ? `Tier ${item.tier}` : 'Other'}
          </span>
        )}
        {item.status === 'processing' && (
          <span className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
            Checking…
          </span>
        )}
        {item.status === 'pending' && (
          <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            Queued
          </span>
        )}
      </span>
    </li>
  );
}
