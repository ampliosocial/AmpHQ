import React from 'react';
import type { Metadata } from 'next';
import { getClientPortalDataAction } from '@/actions/portal';
import ReferDiscountsPageClient from '@/components/portal/ReferDiscountsPageClient';

export const metadata: Metadata = {
  title: 'Refer & Discounts',
};

export const dynamic = 'force-dynamic';

export default async function PortalReferDiscountsPage() {
  const data = await getClientPortalDataAction();

  return (
    <ReferDiscountsPageClient
      companyName={data.companyName}
      clientProfile={data.clientProfile}
    />
  );
}
