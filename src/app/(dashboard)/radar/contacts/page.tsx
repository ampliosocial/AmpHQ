import React from 'react';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getContactsAction } from '@/actions/contacts';
import ContactsView from '@/components/contacts/ContactsView';

export const metadata: Metadata = {
  title: 'Contacts',
};

export const dynamic = 'force-dynamic';

export default async function ContactsPage({ searchParams }: { searchParams: Promise<{ set?: string }> }) {
  const set = (await searchParams).set || null;
  const res = await getContactsAction(set || undefined);
  if (!res.success) {
    if (res.error === 'Unauthorized') redirect('/login');
    return <div className="rounded-[12px] border px-4 py-3 text-[13px] text-[var(--text-secondary)]">{res.error}</div>;
  }
  return <ContactsView key={set || 'sets'} sets={res.sets} guests={res.guests} openSet={set} />;
}
