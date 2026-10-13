import React from 'react';
import { notFound } from 'next/navigation';
import { getClientPortalDataAction } from '@/actions/portal';
import ReferDiscountsPageClient from '@/components/portal/ReferDiscountsPageClient';

interface PageProps {
  params: Promise<{ id: string }>;
}

export const dynamic = 'force-dynamic';

export default async function ClientManagementReferDiscountsPage({ params }: PageProps) {
  const { id } = await params;

  if (!id) {
    notFound();
  }

  const data = await getClientPortalDataAction(id);

  return (
    <ReferDiscountsPageClient
      companyName={data.companyName}
      clientProfile={data.clientProfile}
    />
  );
}
