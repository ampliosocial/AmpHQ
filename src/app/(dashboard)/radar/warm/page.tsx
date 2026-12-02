import React from 'react';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getWarmPoolAction } from '@/actions/warm';
import WarmListView from '@/components/warm/WarmListView';

export const metadata: Metadata = {
  title: 'Warm',
};

export const dynamic = 'force-dynamic';

/** Warm: the channels added from YouTube Radar, laid out like Feelz Bot's Warm list (rate, notes, Prime POC). */
export default async function WarmPage() {
  const res = await getWarmPoolAction();
  if (!res.success) {
    if (res.error === 'Unauthorized') redirect('/login');
    return <div className="rounded-[12px] border px-4 py-3 text-[13px] text-[var(--text-secondary)]">{res.error}</div>;
  }
  return <WarmListView list={res.list} leads={res.leads} pool />;
}
