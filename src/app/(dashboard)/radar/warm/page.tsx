import React from 'react';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getWarmListsAction } from '@/actions/warm';
import WarmListsView from '@/components/warm/WarmListsView';

export const metadata: Metadata = {
  title: 'Warm',
};

export const dynamic = 'force-dynamic';

/** Warm: every set made from YouTube Radar (name, date, who made it, who can open it). */
export default async function WarmPage() {
  const res = await getWarmListsAction();
  if (!res.success) {
    if (res.error === 'Unauthorized') redirect('/login');
    return <div className="rounded-[12px] border px-4 py-3 text-[13px] text-[var(--text-secondary)]">{res.error}</div>;
  }
  return <WarmListsView lists={res.lists} note={res.ready ? undefined : res.note} accessReady={res.accessReady} />;
}
