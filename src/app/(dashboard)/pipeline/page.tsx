import React from 'react';
import type { Metadata } from 'next';
import { getPipelineInitialDataAction } from '@/actions/guests';
import { fullOnlyForSet } from '@/lib/slimGuests';
import OutreachPipelineView from '@/components/pipeline/OutreachPipelineView';

export const metadata: Metadata = {
  title: 'Outreach Pipeline',
};

export const dynamic = 'force-dynamic';

// Find People Server Actions (Oppora) can wait on slow external calls; allow up to 5 minutes.
export const maxDuration = 300;

interface PageProps {
  searchParams?: Promise<{ [key: string]: string | string[] | undefined }>;
}

import { redirect } from 'next/navigation';

export default async function PipelinePage({ searchParams }: PageProps) {
  const resolvedParams = (await searchParams) || {};
  const requestedSetId = typeof resolvedParams.set === 'string' ? resolvedParams.set : undefined;

  // Make Set Library the default lead set viewer when no specific set is requested
  if (!requestedSetId) {
    redirect('/pipeline/sets');
  }

  const { guests, sets, profile, editors } = await getPipelineInitialDataAction(undefined, 'lead');

  const userRole = profile?.role || 'agency_owner';
  const currentUserName = profile?.full_name?.trim() || '';

  return (
    <OutreachPipelineView
      // Full rows only for the open set; the others load when switched to (keeps each page small)
      initialGuests={fullOnlyForSet(guests, requestedSetId)}
      initialSets={sets}
      currentUserRole={userRole}
      editorsList={editors}
      currentUserName={currentUserName}
      currentUserId={profile?.id}
      initialSetId={requestedSetId}
    />
  );
}
