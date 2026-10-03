import React from 'react';
import { getPipelineInitialDataAction } from '@/actions/guests';
import YtSortingView from '@/components/pipeline/YtSortingView';

export const dynamic = 'force-dynamic';

export default async function YtSortingPage() {
  const { guests, sets, profile, editors } = await getPipelineInitialDataAction(undefined, 'yt_sorting');

  const userRole = profile?.role || 'agency_owner';
  const currentUserName = profile?.full_name?.trim() || '';
  const currentUserId = profile?.id || '';

  return (
    <YtSortingView
      initialGuests={guests}
      initialSets={sets}
      currentUserRole={userRole}
      editorsList={editors}
      currentUserName={currentUserName}
      currentUserId={currentUserId}
    />
  );
}
