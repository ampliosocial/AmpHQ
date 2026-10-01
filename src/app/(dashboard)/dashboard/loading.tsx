import React from 'react';

export default function DashboardLoading() {
  return (
    <div className="w-full min-h-[60vh] flex flex-col items-center justify-center space-y-4 animate-in fade-in duration-200">
      <div className="relative flex items-center justify-center">
        <div
          className="w-10 h-10 rounded-full border-2 border-t-transparent animate-spin"
          style={{
            borderColor: 'var(--border-subtle)',
            borderTopColor: 'var(--color-primary)',
          }}
        />
      </div>
      <div className="flex flex-col items-center gap-1">
        <span
          className="text-xs font-semibold tracking-wide"
          style={{ color: 'var(--text-primary)' }}
        >
          Loading workspace...
        </span>
      </div>
    </div>
  );
}
