import React from 'react';
import { getPipelineInitialDataAction } from '@/actions/guests';
import OutreachPipelineView from '@/components/pipeline/OutreachPipelineView';

export const dynamic = 'force-dynamic';

export default async function PipelinePage() {
  const { guests, sets, profile, editors } = await getPipelineInitialDataAction(undefined, 'lead');

  const userRole = profile?.role || 'agency_owner';
  const currentUserName = profile?.full_name?.trim() || '';
  const currentUserId = profile?.id || '';

  return (
    <OutreachPipelineView
      initialGuests={guests}
      initialSets={sets}
      currentUserRole={userRole}
      editorsList={editors}
      currentUserName={currentUserName}
      currentUserId={currentUserId}
    />
  );
}
