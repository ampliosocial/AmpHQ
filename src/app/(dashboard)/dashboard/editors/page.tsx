import React from 'react';
import { getPipelineInitialDataAction } from '@/actions/guests';
import EditorsPipelineView from '@/components/pipeline/EditorsPipelineView';

export const dynamic = 'force-dynamic';

export default async function EditorsPipelinePage() {
  const { guests, sets, profile, editors } = await getPipelineInitialDataAction();

  const currentUserName = profile?.full_name?.trim() || '';
  const currentUserId = profile?.id || '';

  return (
    <EditorsPipelineView
      initialGuests={guests}
      initialSets={sets}
      currentUserRole={profile?.role || 'editor'}
      editorsList={editors}
      currentUserName={currentUserName}
      currentUserId={currentUserId}
    />
  );
}
