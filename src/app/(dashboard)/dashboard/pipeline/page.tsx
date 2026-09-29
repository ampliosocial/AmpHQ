import React from 'react';
import { getGuestsAction, getLeadSetsAction, getCurrentUserProfileAction } from '@/actions/guests';
import LeadPipelineView from '@/components/pipeline/LeadPipelineView';

export const dynamic = 'force-dynamic';

export default async function PipelinePage() {
  const [guests, sets, profile] = await Promise.all([
    getGuestsAction(),
    getLeadSetsAction(),
    getCurrentUserProfileAction(),
  ]);

  const userRole = profile?.role || 'agency_owner';

  return (
    <LeadPipelineView
      initialGuests={guests}
      initialSets={sets}
      currentUserRole={userRole}
    />
  );
}
