import React from 'react';
import type { Metadata } from 'next';
import { getPipelineInitialDataAction } from '@/actions/guests';
import ActiveClientsView from '@/components/pipeline/ActiveClientsView';

export const metadata: Metadata = {
  title: 'Active Clients',
};

export const dynamic = 'force-dynamic';

interface PageProps {
  searchParams?: Promise<{ [key: string]: string | string[] | undefined }>;
}

export default async function ActiveClientsPage({ searchParams }: PageProps) {
  const resolvedParams = (await searchParams) || {};
  const requestedSetId = typeof resolvedParams.set === 'string' ? resolvedParams.set : undefined;

  const { guests, sets, profile, editors } = await getPipelineInitialDataAction(undefined, 'client_lead');

  const userRole = profile?.role || 'agency_owner';
  const currentUserName = profile?.full_name?.trim() || '';

  return (
    <ActiveClientsView
      initialGuests={guests}
      initialSets={sets}
      currentUserRole={userRole}
      editorsList={editors}
      currentUserName={currentUserName}
      currentUserId={profile?.id}
      initialSetId={requestedSetId}
    />
  );
}
