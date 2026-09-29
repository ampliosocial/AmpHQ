import React from 'react';
import {
  getGuestsAction,
  getLeadSetsAction,
  getCurrentUserProfileAction,
  getAgencyEditorsAction,
} from '@/actions/guests';
import LeadPipelineView from '@/components/pipeline/LeadPipelineView';

export const dynamic = 'force-dynamic';

export default async function EditorsPipelinePage() {
  const [guests, sets, profile, editors] = await Promise.all([
    getGuestsAction(),
    getLeadSetsAction(),
    getCurrentUserProfileAction(),
    getAgencyEditorsAction(),
  ]);

  return (
    <LeadPipelineView
      initialGuests={guests}
      initialSets={sets}
      currentUserRole={profile?.role || 'editor'}
      isEditorPipeline={true}
      editorsList={editors}
    />
  );
}
