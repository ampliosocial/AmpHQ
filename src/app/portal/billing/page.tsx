import React from 'react';
import type { Metadata } from 'next';
import { getClientPortalDataAction } from '@/actions/portal';
import BillingPageClient from '@/components/portal/BillingPageClient';

export const metadata: Metadata = {
  title: 'Invoices & Billing',
};

export const dynamic = 'force-dynamic';

export default async function PortalBillingPage() {
  const data = await getClientPortalDataAction();

  return (
    <BillingPageClient
      initialInvoices={data.invoices}
      companyName={data.companyName}
      clientProfile={data.clientProfile}
    />
  );
}
