import React from 'react';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getWarmListAction } from '@/actions/warm';
import WarmListView from '@/components/warm/WarmListView';

export const metadata: Metadata = {
  title: 'Warm Leads',
};

export const dynamic = 'force-dynamic';

export default async function WarmListPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const res = await getWarmListAction(id);
  if (!res.success) {
    if (res.error === 'Unauthorized') redirect('/login');
    return <div className="rounded-[12px] border px-4 py-3 text-[13px] text-[var(--text-secondary)]">{res.error}</div>;
  }
  return <WarmListView list={res.list} leads={res.leads} />;
}
