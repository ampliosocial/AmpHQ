import React from 'react';
import type { Metadata } from 'next';
import { getPipelineInitialDataAction } from '@/actions/guests';
import SetLibraryView from '@/components/pipeline/SetLibraryView';

export const metadata: Metadata = {
  title: 'YT Set Library',
};

export const dynamic = 'force-dynamic';

export default async function YtSetLibraryPage() {
  const { guests, sets, profile, editors } = await getPipelineInitialDataAction(undefined, 'yt_sorting');

  const userRole = profile?.role || 'agency_owner';
  const currentUserName = profile?.full_name?.trim() || '';

  return (
    <SetLibraryView
      initialSets={sets}
      initialGuests={guests}
      pipelineType="yt_sorting"
      title="YT Sorting • Set Library"
      description="Manage, create, and organize batch sets for YouTube channel sorting and classification"
      pipelineHref="/yt-sorting"
      currentUserRole={userRole}
      currentUserName={currentUserName}
      currentUserId={profile?.id}
      editorsList={editors}
    />
  );
}
