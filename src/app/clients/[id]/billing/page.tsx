import React from 'react';
import { notFound } from 'next/navigation';
import { getClientPortalDataAction } from '@/actions/portal';
import BillingPageClient from '@/components/portal/BillingPageClient';

interface PageProps {
  params: Promise<{ id: string }>;
}

export const dynamic = 'force-dynamic';

export default async function ClientManagementBillingPage({ params }: PageProps) {
  const { id } = await params;

  if (!id) {
    notFound();
  }

  const data = await getClientPortalDataAction(id);

  return (
    <BillingPageClient
      initialInvoices={data.invoices}
      companyName={data.companyName}
      clientProfile={data.clientProfile}
    />
  );
}
