import React from 'react';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getOutboxSetsAction } from '@/actions/outbox';
import OutboxSetsView from '@/components/outbox/OutboxSetsView';

export const metadata: Metadata = {
  title: 'Outbox',
};

export const dynamic = 'force-dynamic';

/** Outbox: people from Contacts with an email, getting their 5-email sequence before it goes to Oppora. */
export default async function OutboxPage() {
  const res = await getOutboxSetsAction();
  if (!res.success) {
    if (res.error === 'Unauthorized') redirect('/login');
    return <div className="rounded-[12px] border px-4 py-3 text-[13px] text-[var(--text-secondary)]">{res.error}</div>;
  }
  return <OutboxSetsView sets={res.sets} ready={res.ready} />;
}
