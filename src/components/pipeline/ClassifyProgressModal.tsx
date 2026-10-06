'use client';

import React, { useState, useEffect } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faRobot,
  faCheckCircle,
  faCircleExclamation,
  faSpinner,
  faXmark,
  faWindowMinimize,
  faUpRightAndDownLeftFromCenter,
  faExternalLinkAlt,
} from '@fortawesome/free-solid-svg-icons';
import { faYoutube } from '@fortawesome/free-brands-svg-icons';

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

  if (!isOpen) return null;

  const percentage = total > 0 ? Math.min(100, Math.round((completed / total) * 100)) : 0;
  const currentItem = items.find((i) => i.status === 'processing');

  const getSafeUrl = (raw?: string) => {
    if (!raw) return '#';
    const clean = raw.trim();
    if (clean.startsWith('http://') || clean.startsWith('https://')) return clean;
    return `https://${clean}`;
  };

  // Minimized Toast Notification Style
  if (isMinimized) {
    return (
      <div
        className="fixed bottom-5 right-5 z-[99999] w-80 rounded-[var(--radius-lg)] border shadow-2xl overflow-hidden animate-morph-toast pointer-events-auto"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          boxShadow: '0 12px 36px -4px rgba(0, 0, 0, 0.35)',
        }}
      >
        <div className="p-3 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div
              className="w-7 h-7 rounded-[var(--radius-md)] flex items-center justify-center flex-none"
              style={{
                backgroundColor: 'rgba(25, 162, 0, 0.12)',
                color: 'var(--color-primary)',
              }}
            >
              {isProcessing ? (
                <FontAwesomeIcon icon={faSpinner} className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FontAwesomeIcon icon={faCheckCircle} className="w-3.5 h-3.5 text-emerald-500" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="truncate text-[var(--color-table-title)]">
                  {isProcessing ? 'Classifying Channels' : 'Classification Complete'}
                </span>
                <span className="text-[11px] font-semibold text-[var(--text-secondary)] flex-none ml-1.5">
                  {completed}/{total}
                </span>
              </div>
              {isProcessing && currentItem && (
                <p className="text-[10.5px] text-[var(--text-muted)] truncate mt-0.5">
                  {currentItem.company}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1 flex-none">
            {/* Maximize Button */}
            <button
              type="button"
              onClick={() => setIsMinimized(false)}
              className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer"
              title="Maximize"
            >
              <FontAwesomeIcon icon={faUpRightAndDownLeftFromCenter} className="w-3.5 h-3.5" />
            </button>
            {!isProcessing && (
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer"
                title="Close"
              >
                <FontAwesomeIcon icon={faXmark} className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Bottom Completion Bar */}
        <div
          className="w-full h-1.5 overflow-hidden"
          style={{ backgroundColor: 'var(--border-subtle)' }}
        >
          <div
            className="h-full transition-all duration-300"
            style={{
              width: `${percentage}%`,
              backgroundColor: 'var(--color-primary)',
            }}
          />
        </div>
      </div>
    );
  }

  // Full Modal View
  return (
    <div className="fixed inset-0 top-0 left-0 w-screen h-screen z-[99999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm pointer-events-auto">
      <div
        className="w-full max-w-xl rounded-[var(--radius-xl)] border shadow-2xl overflow-hidden flex flex-col max-h-[85vh] animate-morph-modal"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-primary)',
        }}
      >
        {/* Header */}
        <div
          className="px-5 py-4 border-b flex items-center justify-between"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-app)',
          }}
        >
          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 rounded-[var(--radius-md)] flex items-center justify-center"
              style={{
                backgroundColor: 'rgba(25, 162, 0, 0.12)',
                color: 'var(--color-primary)',
              }}
            >
              <FontAwesomeIcon icon={faRobot} className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[var(--color-table-title)]">
                Channel Classifier
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                {isProcessing
                  ? `Analyzing channels (${completed}/${total})...`
                  : `Completed classification of ${completed} channel(s)`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Minimize Button */}
            <button
              type="button"
              onClick={() => setIsMinimized(true)}
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer"
              title="Minimize to notification"
            >
              <FontAwesomeIcon icon={faWindowMinimize} className="w-3.5 h-3.5" />
            </button>

            {!isProcessing && (
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer"
                title="Close"
              >
                <FontAwesomeIcon icon={faXmark} className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Content */}
        <div className="p-5 space-y-5 overflow-y-auto flex-1">
          {/* Progress bar */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-[var(--text-secondary)]">Overall Progress</span>
              <span className="font-bold" style={{ color: 'var(--color-primary)' }}>
                {completed} / {total} ({percentage}%)
              </span>
            </div>
            <div
              className="w-full h-2 rounded-full overflow-hidden"
              style={{ backgroundColor: 'var(--border-subtle)' }}
            >
              <div
                className="h-full transition-all duration-300 rounded-full"
                style={{
                  width: `${percentage}%`,
                  backgroundColor: 'var(--color-primary)',
                }}
              />
            </div>
          </div>

          {/* Currently Analyzing Card (No pulse, Clickable YouTube link) */}
          {isProcessing && currentItem && (
            <div
              className="p-3.5 rounded-[var(--radius-lg)] border flex items-center gap-3 transition-colors"
              style={{
                backgroundColor: 'var(--bg-app)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center flex-none"
                style={{ backgroundColor: 'rgba(25, 162, 0, 0.15)', color: 'var(--color-primary)' }}
              >
                <FontAwesomeIcon icon={faSpinner} className="w-4 h-4 animate-spin" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold truncate text-[var(--text-primary)]">
                    {currentItem.company}
                  </span>
                  {currentItem.youtubeUrl && (
                    <a
                      href={getSafeUrl(currentItem.youtubeUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[10.5px] text-red-600 hover:text-red-700 hover:underline flex items-center gap-1 font-semibold truncate cursor-pointer transition-colors"
                      title="Open YouTube channel in new tab"
                    >
                      <FontAwesomeIcon icon={faYoutube} className="w-3.5 h-3.5 flex-none" />
                      <span className="truncate">{currentItem.youtubeUrl}</span>
                      <FontAwesomeIcon icon={faExternalLinkAlt} className="w-2.5 h-2.5 flex-none opacity-70" />
                    </a>
                  )}
                </div>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                  {currentItem.stepDetail || 'Fetching channel metadata & recent video duration signals...'}
                </p>
              </div>
            </div>
          )}

          {/* Stats Badges */}
          <div className="grid grid-cols-4 gap-2">
            <div
              className="p-2.5 rounded-[var(--radius-md)] border text-center"
              style={{
                backgroundColor: 'rgba(16, 185, 129, 0.08)',
                borderColor: 'rgba(16, 185, 129, 0.25)',
              }}
            >
              <div className="text-xs text-emerald-600 font-semibold">Tier A • Podcast</div>
              <div className="text-lg font-bold text-emerald-600">{stats.tierA}</div>
            </div>
            <div
              className="p-2.5 rounded-[var(--radius-md)] border text-center"
              style={{
                backgroundColor: 'rgba(59, 130, 246, 0.08)',
                borderColor: 'rgba(59, 130, 246, 0.25)',
              }}
            >
              <div className="text-xs text-blue-600 font-semibold">Tier B • Long Form</div>
              <div className="text-lg font-bold text-blue-600">{stats.tierB}</div>
            </div>
            <div
              className="p-2.5 rounded-[var(--radius-md)] border text-center"
              style={{
                backgroundColor: 'rgba(245, 158, 11, 0.08)',
                borderColor: 'rgba(245, 158, 11, 0.25)',
              }}
            >
              <div className="text-xs text-amber-600 font-semibold">Tier C • Others</div>
              <div className="text-lg font-bold text-amber-600">{stats.tierC}</div>
            </div>
            <div
              className="p-2.5 rounded-[var(--radius-md)] border text-center"
              style={{
                backgroundColor: 'rgba(239, 68, 68, 0.08)',
                borderColor: 'rgba(239, 68, 68, 0.25)',
              }}
            >
              <div className="text-xs text-red-500 font-semibold">Errors</div>
              <div className="text-lg font-bold text-red-500">{stats.failed}</div>
            </div>
          </div>

          {/* Detailed item list */}
          <div className="space-y-1.5">
            <h4 className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">
              Channel Queue
            </h4>
            <div
              className="max-h-48 overflow-y-auto space-y-1 rounded-[var(--radius-md)] border p-2 text-xs"
              style={{
                backgroundColor: 'var(--bg-app)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              {items.map((item) => (
                <div
                  key={item.guestId}
                  className="flex items-center justify-between p-2 rounded hover:bg-[var(--bg-surface)] transition-colors"
                >
                  <div className="flex items-center gap-2 min-w-0 pr-2">
                    {item.status === 'processing' && (
                      <FontAwesomeIcon
                        icon={faSpinner}
                        className="w-3.5 h-3.5 text-green-500 animate-spin flex-none"
                      />
                    )}
                    {item.status === 'success' && (
                      <FontAwesomeIcon
                        icon={faCheckCircle}
                        className="w-3.5 h-3.5 text-emerald-500 flex-none"
                      />
                    )}
                    {item.status === 'error' && (
                      <FontAwesomeIcon
                        icon={faCircleExclamation}
                        className="w-3.5 h-3.5 text-red-500 flex-none"
                      />
                    )}
                    {item.status === 'pending' && (
                      <div className="w-3.5 h-3.5 rounded-full border border-dashed border-gray-400 flex-none" />
                    )}

                    <span className="font-semibold truncate text-[var(--text-primary)]">
                      {item.company}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 flex-none">
                    {item.youtubeUrl && (
                      <a
                        href={getSafeUrl(item.youtubeUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-red-500 hover:text-red-600 p-1"
                        title="Open channel"
                      >
                        <FontAwesomeIcon icon={faYoutube} className="w-3 h-3" />
                      </a>
                    )}
                    {item.status === 'success' && item.tier && (
                      <span
                        className="px-2 py-0.5 rounded text-[10px] font-bold text-white"
                        style={{
                          backgroundColor:
                            item.tier === 'A'
                              ? '#10b981'
                              : item.tier === 'B'
                                ? '#3b82f6'
                                : '#f59e0b',
                        }}
                      >
                        Tier {item.tier}
                      </span>
                    )}
                    {item.status === 'error' && (
                      <span className="text-[10px] text-red-500 font-medium truncate max-w-[150px] inline-block">
                        {item.error || 'Error'}
                      </span>
                    )}
                    {item.status === 'processing' && (
                      <span className="text-[10px] text-green-600 font-semibold animate-pulse">
                        Analyzing...
                      </span>
                    )}
                    {item.status === 'pending' && (
                      <span className="text-[10px] text-[var(--text-muted)]">Queued</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div
          className="px-5 py-3 border-t flex items-center justify-end gap-2.5"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-app)',
          }}
        >
          {isProcessing ? (
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-1.5 text-xs font-semibold rounded-[var(--radius-md)] border text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              Stop Classification
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-1.5 text-xs font-semibold rounded-[var(--radius-md)] text-white shadow-sm transition-opacity hover:opacity-90 cursor-pointer"
              style={{
                backgroundColor: 'var(--color-primary)',
                color: 'var(--color-button-text)',
              }}
            >
              Done
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
