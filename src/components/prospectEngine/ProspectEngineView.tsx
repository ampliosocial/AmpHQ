'use client';

import React, { useState } from 'react';
import SeedPlaylistsTab from './SeedPlaylistsTab';
import DiscoveryTab from './DiscoveryTab';
import ProspectsTab from './ProspectsTab';

type TabKey = 'discovery' | 'seeds' | 'prospects' | 'icp' | 'runs';

/** The five areas of the engine. Tabs not built yet are shown, but marked as coming next. */
const TABS: { key: TabKey; label: string; ready: boolean }[] = [
  { key: 'discovery', label: 'Discovery', ready: true },
  { key: 'seeds', label: 'Seed Playlists', ready: true },
  { key: 'prospects', label: 'Prospects', ready: true },
  { key: 'icp', label: 'ICP Settings', ready: false },
  { key: 'runs', label: 'Run History', ready: false },
];

export default function ProspectEngineView() {
  const [tab, setTab] = useState<TabKey>('discovery');

  return (
    <div className="space-y-4 w-full min-w-0">
      <div
        className="flex items-center gap-5 px-4 pt-3 rounded-[var(--radius-lg)] border overflow-x-auto no-scrollbar"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        role="tablist"
        aria-label="Prospect Engine sections"
      >
        {TABS.map((t) => {
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={active}
              disabled={!t.ready}
              onClick={() => t.ready && setTab(t.key)}
              className="relative pb-2.5 text-xs font-semibold whitespace-nowrap flex items-center gap-1.5 transition-colors cursor-pointer disabled:cursor-not-allowed"
              style={{ color: active ? 'var(--color-primary)' : t.ready ? 'var(--text-secondary)' : 'var(--text-muted)' }}
              title={t.ready ? undefined : 'Coming in the next phase'}
            >
              {t.label}
              {!t.ready && (
                <span
                  className="px-1.5 rounded-full text-[9.5px] font-semibold"
                  style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-muted)' }}
                >
                  Soon
                </span>
              )}
              {active && (
                <span className="absolute bottom-0 left-0 right-0 h-[2px] rounded-full" style={{ backgroundColor: 'var(--color-primary)' }} />
              )}
            </button>
          );
        })}
      </div>

      {tab === 'discovery' && <DiscoveryTab onOpenProspects={() => setTab('prospects')} />}
      {tab === 'seeds' && <SeedPlaylistsTab />}
      {tab === 'prospects' && <ProspectsTab />}
    </div>
  );
}
