import React from 'react';
import { getClientPortalDataAction } from '@/actions/portal';
import BillingPageClient from '@/components/portal/BillingPageClient';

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
