'use client';

import React, { useEffect, useState } from 'react';
import {
  SFIcon,
  sfExclamationmarkWarninglightFill,
  sfArrowClockwise,
  sfArrowLeft,
  sfDocOnDoc,
  sfCheckmark,
  sfChevronDown,
} from '@/components/icons';

interface ErrorProps {
  error: Error & { digest?: string };
  retry: () => void;
}

export default function DashboardError({ error, retry }: ErrorProps) {
  const [copied, setCopied] = useState(false);
  const [showDetails, setShowDetails] = useState(false);

  useEffect(() => {
    console.error('Dashboard Error caught by error boundary:', error);
  }, [error]);

  const fullErrorLog = `${error?.name || 'Error'}: ${error?.message || 'Unknown error'}\n${error?.digest ? `Digest: ${error.digest}\n` : ''}${error?.stack || ''}`;

  const handleCopyLog = () => {
    try {
      navigator.clipboard.writeText(fullErrorLog);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/40 backdrop-blur-md animate-in fade-in duration-200">
      <div
        className="w-full max-w-lg rounded-[var(--radius-xl)] border shadow-2xl overflow-hidden flex flex-col animate-in zoom-in-95 duration-200"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.4), 0 0 0 1px var(--border-subtle)',
        }}
      >
        {/* Top Header */}
        <div
          className="flex items-center gap-3 p-4 sm:p-5 border-b"
          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-app)' }}
        >
          <div
            className="w-10 h-10 rounded-full flex items-center justify-center text-amber-500 shrink-0"
            style={{ backgroundColor: 'rgba(245, 158, 11, 0.12)' }}
          >
            <SFIcon icon={sfExclamationmarkWarninglightFill} className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-sm font-bold text-[var(--text-primary)]">
              Application Encountered An Error
            </h2>
            <p className="text-[11px] text-[var(--text-muted)] truncate">
              {error?.digest ? `Error ID: ${error.digest}` : 'Client-side runtime exception'}
            </p>
          </div>
        </div>

        {/* Error Body */}
        <div className="p-4 sm:p-5 space-y-3.5">
          {/* Main Error Message Box */}
          <div
            className="p-3.5 rounded-[var(--radius-md)] border font-mono text-xs leading-relaxed break-words"
            style={{
              backgroundColor: 'rgba(239, 68, 68, 0.06)',
              borderColor: 'rgba(239, 68, 68, 0.2)',
              color: 'var(--text-primary)',
            }}
          >
            <div className="font-bold text-rose-500 mb-1 font-sans text-xs flex items-center justify-between">
              <span>{error?.name || 'Error'}</span>
              <button
                type="button"
                onClick={handleCopyLog}
                className="flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-semibold transition-colors cursor-pointer border"
                style={{
                  backgroundColor: copied ? 'rgba(16, 185, 129, 0.15)' : 'var(--bg-surface)',
                  color: copied ? '#10b981' : 'var(--text-secondary)',
                  borderColor: copied ? '#10b981' : 'var(--border-subtle)',
                }}
                title="Copy complete error log to clipboard"
              >
                <SFIcon icon={copied ? sfCheckmark : sfDocOnDoc} className="w-3 h-3" />
                <span>{copied ? 'Copied Log!' : 'Copy Error Log'}</span>
              </button>
            </div>
            <div className="text-[12px] font-medium text-rose-400 select-all">
              {error?.message || 'An unexpected runtime error occurred.'}
            </div>
          </div>

          {/* Collapsible Stack Trace */}
          {error?.stack && (
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => setShowDetails(!showDetails)}
                className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
              >
                <SFIcon
                  icon={sfChevronDown}
                  className={`w-3 h-3 transition-transform duration-150 ${showDetails ? 'rotate-180' : ''}`}
                />
                <span>{showDetails ? 'Hide Stack Trace' : 'View Full Stack Trace'}</span>
              </button>

              {showDetails && (
                <pre
                  className="p-3 rounded-[var(--radius-md)] border text-[10.5px] leading-tight font-mono overflow-x-auto max-h-48 text-[var(--text-muted)] select-all"
                  style={{
                    backgroundColor: 'var(--bg-app)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  {error.stack}
                </pre>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div
          className="flex items-center justify-between p-4 border-t gap-2"
          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-app)' }}
        >
          <button
            type="button"
            onClick={handleCopyLog}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--radius-md)] text-xs font-semibold border cursor-pointer hover:bg-[var(--bg-surface-hover)] transition-colors"
            style={{
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
              backgroundColor: 'var(--bg-surface)',
            }}
          >
            <SFIcon icon={copied ? sfCheckmark : sfDocOnDoc} className="w-3.5 h-3.5" />
            <span>{copied ? 'Copied' : 'Copy Log'}</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.history.back()}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-[var(--radius-md)] text-xs font-semibold border cursor-pointer hover:bg-[var(--bg-surface-hover)] transition-colors"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
                backgroundColor: 'var(--bg-surface)',
              }}
            >
              <SFIcon icon={sfArrowLeft} className="w-3 h-3" />
              <span>Back</span>
            </button>

            <button
              type="button"
              onClick={() => {
                try {
                  retry();
                } catch {
                  window.location.reload();
                }
              }}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-[var(--radius-md)] text-xs font-semibold text-white cursor-pointer hover:opacity-90 transition-opacity shadow-xs"
              style={{
                backgroundColor: 'var(--color-primary)',
              }}
            >
              <SFIcon icon={sfArrowClockwise} className="w-3.5 h-3.5" />
              <span>Reload Page</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

