import { redirect } from 'next/navigation';
import { getPortalCaller } from '@/lib/portalAccess';
import React from 'react';
import type { Metadata } from 'next';
import { getClientPortalDataAction } from '@/actions/portal';
import BillingPageClient from '@/components/portal/BillingPageClient';

export const metadata: Metadata = {
  title: 'Invoices & Billing',
};

// Billing data should be fresh - use short revalidation (5 minutes)
export const revalidate = 300;

export default async function PortalBillingPage() {
  // Client logins only get the calendar and downloads
  if ((await getPortalCaller())?.isClient) redirect('/portal/content-calendar');

  const data = await getClientPortalDataAction();

  return (
    <BillingPageClient
      initialInvoices={data.invoices}
      companyName={data.companyName}
      clientProfile={data.clientProfile}
    />
  );
}
