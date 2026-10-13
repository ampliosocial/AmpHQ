import React from 'react';
import { notFound } from 'next/navigation';
import { getClientPortalDataAction } from '@/actions/portal';
import ClientOverviewView from '@/components/portal/ClientOverviewView';

interface PageProps {
  params: Promise<{ id: string }>;
}

export const dynamic = 'force-dynamic';

export default async function ClientManagementOverviewPage({ params }: PageProps) {
  const { id } = await params;

  if (!id) {
    notFound();
  }

  const portalData = await getClientPortalDataAction(id);

  return (
    <ClientOverviewView
      data={portalData}
      basePath={`/clients/${id}`}
    />
  );
}
