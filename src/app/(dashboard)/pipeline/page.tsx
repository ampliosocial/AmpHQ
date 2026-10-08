import React from 'react';
import { getPipelineInitialDataAction } from '@/actions/guests';
import OutreachPipelineView from '@/components/pipeline/OutreachPipelineView';

export const dynamic = 'force-dynamic';

interface PageProps {
  searchParams?: Promise<{ [key: string]: string | string[] | undefined }> | { [key: string]: string | string[] | undefined };
}

export default async function PipelinePage({ searchParams }: PageProps) {
  const resolvedParams = (await Promise.resolve(searchParams)) || {};
  const requestedSetId = typeof resolvedParams.set === 'string' ? resolvedParams.set : undefined;

  const { guests, sets, profile, editors } = await getPipelineInitialDataAction(undefined, 'lead');

  const userRole = profile?.role || 'agency_owner';
  const currentUserName = profile?.full_name?.trim() || '';

  return (
    <OutreachPipelineView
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
