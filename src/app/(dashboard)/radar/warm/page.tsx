import React from 'react';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getRadarDataAction } from '@/actions/radar';
import RadarView from '@/components/radar/RadarView';

export const metadata: Metadata = {
  title: 'Warm',
};

export const dynamic = 'force-dynamic';

export default async function WarmPage() {
  const res = await getRadarDataAction('added');
  if (!res.success) {
    if (res.error === 'Unauthorized') redirect('/login');
    return <div className="rounded-[12px] border px-4 py-3 text-[13px] text-[var(--text-secondary)]">{res.error}</div>;
  }
  return <RadarView initial={res} mode="warm" />;
}
