import React from 'react';

/**
 * Page loading state: a small rotating 3D cube in the blue palette, over a
 * soft skeleton of the page (cards + table rows with a moving sheen).
 * Pure CSS (transform/opacity only), so it costs nothing in speed and keeps
 * animating smoothly while the page's data streams in.
 */
export default function PageLoader({ variant = 'table' }: { variant?: 'table' | 'cards' }) {
  return (
    <div className="w-full animate-in fade-in duration-200" role="status" aria-live="polite">
      <div className="flex items-center gap-3 mb-6 px-0.5">
        <div className="amp-cube-wrap" aria-hidden><div className="amp-cube"><span /><span /><span /><span /><span /><span /></div><i /></div>
        <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-secondary)' }}>
          Loading your workspace…
        </span>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6" aria-hidden>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="ui-card p-5">
            <div className="amp-skel h-3 w-24" />
            <div className="amp-skel h-7 w-16 mt-4" />
            <div className="amp-skel h-2.5 w-28 mt-3" />
          </div>
        ))}
      </div>

      {variant === 'table' && (
        <div className="ui-card p-4" aria-hidden>
          <div className="amp-skel h-8 w-full mb-3" style={{ borderRadius: 8 }} />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="flex items-center gap-4 py-3" style={{ opacity: 1 - i * 0.12 }}>
              <div className="amp-skel h-4 w-4" style={{ borderRadius: 5 }} />
              <div className="amp-skel h-3.5 w-40" />
              <div className="amp-skel h-3.5 w-16 hidden sm:block" />
              <div className="amp-skel h-5 w-20 ml-auto" style={{ borderRadius: 999 }} />
            </div>
          ))}
        </div>
      )}
      <span className="sr-only">Loading</span>
    </div>
  );
}
