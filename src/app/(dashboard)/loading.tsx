import React from 'react';

export default function DashboardLoading() {
  return (
    <div className="w-full min-h-[60vh] flex items-center justify-center animate-in fade-in duration-200">
      <div
        className="w-8 h-8 rounded-full border-2 border-t-transparent animate-spin"
        style={{
          borderColor: 'var(--border-subtle)',
          borderTopColor: 'var(--color-primary)',
        }}
      />
    </div>
  );
}
