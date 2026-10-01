import React from 'react';
import { getPipelineInitialDataAction } from '@/actions/guests';
import LeadPipelineView from '@/components/pipeline/LeadPipelineView';

export const dynamic = 'force-dynamic';

export default async function PipelinePage() {
  const { guests, sets, profile, editors } = await getPipelineInitialDataAction();

  const userRole = profile?.role || 'agency_owner';

  return (
    <LeadPipelineView
      initialGuests={guests}
      initialSets={sets}
      currentUserRole={userRole}
      editorsList={editors}
    />
  );
}
