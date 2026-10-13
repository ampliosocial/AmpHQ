import React from 'react';
import { getClientPortalDataAction } from '@/actions/portal';
import CommunicationPageClient from '@/components/portal/CommunicationPageClient';

export const dynamic = 'force-dynamic';

export default async function PortalCommunicationPage() {
  const data = await getClientPortalDataAction();

  return (
    <CommunicationPageClient
      initialThreads={data.threads}
      initialMessages={data.messages}
      companyName={data.companyName}
      clientName={data.clientName}
    />
  );
}
