import React from 'react';
import { getPipelineInitialDataAction } from '@/actions/guests';
import LeadPipelineView from '@/components/pipeline/LeadPipelineView';

export const dynamic = 'force-dynamic';

export default async function EditorsPipelinePage() {
  const { guests, sets, profile, editors } = await getPipelineInitialDataAction();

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
