import React from 'react';
import { getClientPortalDataAction } from '@/actions/portal';
import ClientOverviewView from '@/components/portal/ClientOverviewView';

export const dynamic = 'force-dynamic';

export default async function ClientPortalOverviewPage() {
  const data = await getClientPortalDataAction();

  return <ClientOverviewView data={data} basePath="/portal" />;
}

