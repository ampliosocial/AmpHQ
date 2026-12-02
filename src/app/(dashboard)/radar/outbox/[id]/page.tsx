import React from 'react';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getOutboxSetAction } from '@/actions/outbox';
import OutboxView from '@/components/outbox/OutboxView';

export const metadata: Metadata = {
  title: 'Outbox',
};

export const dynamic = 'force-dynamic';

export default async function OutboxSetPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const res = await getOutboxSetAction(id);
  if (!res.success) {
    if (res.error === 'Unauthorized') redirect('/login');
    return <div className="rounded-[12px] border px-4 py-3 text-[13px] text-[var(--text-secondary)]">{res.error}</div>;
  }
  return <OutboxView set={res.set} people={res.people} />;
}
