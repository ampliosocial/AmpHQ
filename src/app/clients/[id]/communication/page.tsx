import React from 'react';
import { notFound } from 'next/navigation';
import { getClientPortalDataAction } from '@/actions/portal';
import CommunicationPageClient from '@/components/portal/CommunicationPageClient';

interface PageProps {
  params: Promise<{ id: string }>;
}

export const dynamic = 'force-dynamic';

export default async function ClientManagementCommunicationPage({ params }: PageProps) {
  const { id } = await params;

  if (!id) {
    notFound();
  }

  const data = await getClientPortalDataAction(id);

  return (
    <CommunicationPageClient
      initialThreads={data.threads}
      initialMessages={data.messages}
      companyName={data.companyName}
      clientName={data.clientName}
    />
  );
}
