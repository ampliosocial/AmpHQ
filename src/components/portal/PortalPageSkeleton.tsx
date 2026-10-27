'use client';

import React from 'react';

export default function PortalPageSkeleton() {
  return (
    <div className="w-full space-y-6 animate-pulse select-none">
      {/* Header bar skeleton */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-[var(--border-subtle)]">
        <div className="space-y-2">
          <div className="h-6 w-48 bg-[var(--bg-subtle)] rounded-lg" />
          <div className="h-3.5 w-72 bg-[var(--bg-subtle)] rounded" />
        </div>
        <div className="h-8 w-28 bg-[var(--bg-subtle)] rounded-xl" />
      </div>

      {/* Metrics / cards skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-3"
          >
            <div className="flex justify-between items-center">
              <div className="h-7 w-7 rounded-lg bg-[var(--bg-subtle)]" />
              <div className="h-5 w-8 rounded bg-[var(--bg-subtle)]" />
            </div>
            <div className="space-y-1.5 pt-2 border-t border-[var(--border-subtle)]">
              <div className="h-3 w-full bg-[var(--bg-subtle)] rounded" />
              <div className="h-3 w-3/4 bg-[var(--bg-subtle)] rounded" />
            </div>
          </div>
        ))}
      </div>

      {/* Content Canvas / Table skeleton */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden shadow-xs">
        <div className="p-4 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] flex items-center justify-between">
          <div className="h-4 w-36 bg-[var(--bg-surface)] rounded" />
          <div className="h-4 w-20 bg-[var(--bg-surface)] rounded" />
        </div>
        <div className="p-4 space-y-3">
          {[1, 2, 3, 4, 5].map((row) => (
            <div
              key={row}
              className="h-12 w-full rounded-xl bg-[var(--bg-subtle)] flex items-center px-4 justify-between"
            >
              <div className="flex items-center gap-3">
                <div className="w-6 h-6 rounded-md bg-[var(--bg-surface)]" />
                <div className="h-4 w-32 bg-[var(--bg-surface)] rounded" />
              </div>
              <div className="h-4 w-24 bg-[var(--bg-surface)] rounded hidden sm:block" />
              <div className="h-6 w-16 bg-[var(--bg-surface)] rounded-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
