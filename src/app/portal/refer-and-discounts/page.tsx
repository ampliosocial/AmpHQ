import { redirect } from 'next/navigation';
import { getPortalCaller } from '@/lib/portalAccess';
import React from 'react';
import type { Metadata } from 'next';
import { getClientPortalDataAction } from '@/actions/portal';
import ReferDiscountsPageClient from '@/components/portal/ReferDiscountsPageClient';

export const metadata: Metadata = {
  title: 'Refer & Discounts',
};

// This page content is mostly static - use ISR with 1 hour revalidation instead of force-dynamic
export const revalidate = 3600;

export default async function PortalReferDiscountsPage() {
  // Client logins only get the calendar and downloads
  if ((await getPortalCaller())?.isClient) redirect('/portal/content-calendar');

  const data = await getClientPortalDataAction();

  return (
    <ReferDiscountsPageClient
      companyName={data.companyName}
      clientProfile={data.clientProfile}
    />
  );
}
