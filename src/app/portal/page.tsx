import React from 'react';
import type { Metadata } from 'next';
import { getClientPortalDataAction } from '@/actions/portal';
import ClientOverviewView from '@/components/portal/ClientOverviewView';

export const metadata: Metadata = {
  title: 'Client Portal • Overview',
};

export const dynamic = 'force-dynamic';

export default async function ClientPortalOverviewPage() {
  const data = await getClientPortalDataAction();

  return <ClientOverviewView data={data} basePath="/portal" />;
}

