import React from 'react';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getRadarDataAction } from '@/actions/radar';
import RadarView from '@/components/radar/RadarView';

export const metadata: Metadata = {
  title: 'YouTube Radar',
};

export const dynamic = 'force-dynamic';

export default async function RadarPage() {
  const res = await getRadarDataAction('review');
  if (!res.success) {
    if (res.error === 'Unauthorized') redirect('/login');
    return (
      <div className="rounded-[12px] border px-4 py-3 text-[13px] text-[var(--text-secondary)]" style={{ borderColor: 'var(--border-subtle)' }}>
        {res.error}
      </div>
    );
  }
  return <RadarView initial={res} />;
}
