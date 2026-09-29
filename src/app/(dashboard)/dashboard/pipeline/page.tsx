import React from 'react';
import { getGuestsAction, getLeadSetsAction } from '@/actions/guests';
import LeadPipelineView from '@/components/pipeline/LeadPipelineView';

export const dynamic = 'force-dynamic';

export default async function PipelinePage() {
  const [guests, sets] = await Promise.all([
    getGuestsAction(),
    getLeadSetsAction(),
  ]);

  return <LeadPipelineView initialGuests={guests} initialSets={sets} />;
}
