import React from 'react';
import type { Metadata } from 'next';
import { getPipelineInitialDataAction } from '@/actions/guests';
import { slimGuestsForLibrary } from '@/lib/slimGuests';
import SetLibraryView from '@/components/pipeline/SetLibraryView';

export const metadata: Metadata = {
  title: 'Sorting Library',
};

export const dynamic = 'force-dynamic';

interface PageProps {
  searchParams?: Promise<{ [key: string]: string | string[] | undefined }>;
}

export default async function YtSetLibraryPage({ searchParams }: PageProps) {
  const resolvedParams = (await searchParams) || {};
  const highlightedSetId = typeof resolvedParams.highlight === 'string' ? resolvedParams.highlight : undefined;

  const { guests, sets, profile, editors } = await getPipelineInitialDataAction(undefined, 'yt_sorting');

  const userRole = profile?.role || 'agency_owner';
  const currentUserName = profile?.full_name?.trim() || '';

  return (
    <SetLibraryView
      initialSets={sets}
      initialGuests={slimGuestsForLibrary(guests)}
      pipelineType="yt_sorting"
      title="Sorting Library"
      description="Manage, create, and organize batch sets for YouTube channel sorting and classification"
      pipelineHref="/yt-sorting"
      currentUserRole={userRole}
      currentUserName={currentUserName}
      currentUserId={profile?.id}
      editorsList={editors}
      highlightedSetId={highlightedSetId}
    />
  );
}
