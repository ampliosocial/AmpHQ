import React from 'react';
import type { Metadata } from 'next';
import { getPipelineInitialDataAction } from '@/actions/guests';
import ClientLeadsView from '@/components/pipeline/ClientLeadsView';

export const metadata: Metadata = {
  title: 'Client Leads',
};

export const dynamic = 'force-dynamic';

interface PageProps {
  searchParams?: Promise<{ [key: string]: string | string[] | undefined }>;
}

export default async function ClientLeadsPage({ searchParams }: PageProps) {
  const resolvedParams = (await searchParams) || {};
  const requestedSetId = typeof resolvedParams.set === 'string' ? resolvedParams.set : undefined;

  const { guests, sets, profile, editors } = await getPipelineInitialDataAction(undefined, 'client_lead');

  const userRole = profile?.role || 'agency_owner';
  const currentUserName = profile?.full_name?.trim() || '';

  return (
    <ClientLeadsView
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
