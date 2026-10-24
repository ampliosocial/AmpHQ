'use client';

import React, { useEffect } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faTriangleExclamation, faRotateRight, faArrowLeft } from '@fortawesome/free-solid-svg-icons';

interface ErrorProps {
  error: Error & { digest?: string };
  retry: () => void;
}

export default function DashboardError({ error, retry }: ErrorProps) {
  useEffect(() => {
    // Log unexpected errors for monitoring
    console.error('Dashboard Error caught by error boundary:', error);
  }, [error]);

  return (
    <div className="w-full min-h-[60vh] flex items-center justify-center p-6 animate-in fade-in duration-200">
      <div
        className="w-full max-w-md p-6 rounded-[var(--radius-xl)] border shadow-xl text-center flex flex-col items-center gap-4"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div
          className="w-12 h-12 rounded-full flex items-center justify-center text-amber-500"
          style={{ backgroundColor: 'rgba(245, 158, 11, 0.12)' }}
        >
          <FontAwesomeIcon icon={faTriangleExclamation} className="w-5 h-5" />
        </div>

        <div>
          <h2 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
            This page couldn't load
          </h2>
          <p className="text-xs mt-1 text-[var(--text-muted)] max-w-xs mx-auto">
            {error?.message && !error.message.includes('digest')
              ? error.message
              : 'An unexpected connection or rendering issue occurred. Reload to try again, or go back.'}
          </p>
        </div>

        <div className="flex items-center gap-2.5 mt-2">
          <button
            type="button"
            onClick={() => {
              try {
                retry();
              } catch {
                window.location.reload();
              }
            }}
            className="flex items-center gap-2 px-4 py-2 rounded-[var(--radius-md)] text-xs font-semibold cursor-pointer transition-colors shadow-xs"
            style={{
              backgroundColor: 'var(--color-primary)',
              color: '#ffffff',
            }}
          >
            <FontAwesomeIcon icon={faRotateRight} className="w-3 h-3" />
            <span>Reload</span>
          </button>

          <button
            type="button"
            onClick={() => window.history.back()}
            className="flex items-center gap-2 px-4 py-2 rounded-[var(--radius-md)] text-xs font-semibold border cursor-pointer transition-colors"
            style={{
              backgroundColor: 'transparent',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <FontAwesomeIcon icon={faArrowLeft} className="w-3 h-3" />
            <span>Back</span>
          </button>
        </div>
      </div>
    </div>
  );
}
