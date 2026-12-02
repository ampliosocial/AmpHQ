import React from 'react';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getWarmListsAction } from '@/actions/warm';
import WarmListsView from '@/components/warm/WarmListsView';

export const metadata: Metadata = {
  title: 'Warm Leads',
};

export const dynamic = 'force-dynamic';

export default async function WarmLeadsPage() {
  const res = await getWarmListsAction();
  if (!res.success) {
    if (res.error === 'Unauthorized') redirect('/login');
    return <div className="rounded-[12px] border px-4 py-3 text-[13px] text-[var(--text-secondary)]">{res.error}</div>;
  }
  return <WarmListsView lists={res.lists} note={res.ready ? undefined : res.note} />;
}
