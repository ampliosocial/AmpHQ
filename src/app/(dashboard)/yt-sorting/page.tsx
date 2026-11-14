import React from 'react';
import type { Metadata } from 'next';
import { getPipelineInitialDataAction } from '@/actions/guests';
import { fullOnlyForSet } from '@/lib/slimGuests';
import YtSortingView from '@/components/pipeline/YtSortingView';

export const metadata: Metadata = {
  title: 'YT Sorting Pipeline',
};

export const dynamic = 'force-dynamic';

interface PageProps {
  searchParams?: Promise<{ [key: string]: string | string[] | undefined }>;
}

import { redirect } from 'next/navigation';

export default async function YtSortingPage({ searchParams }: PageProps) {
  const resolvedParams = (await searchParams) || {};
  const requestedSetId = typeof resolvedParams.set === 'string' ? resolvedParams.set : undefined;

  // Make Sorting Library the default set viewer when no specific set is requested
  if (!requestedSetId) {
    redirect('/yt-sorting/sets');
  }

  const { guests, sets, profile, editors } = await getPipelineInitialDataAction(undefined, 'yt_sorting');

  const userRole = profile?.role || 'agency_owner';
  const currentUserName = profile?.full_name?.trim() || '';

  return (
    <YtSortingView
      // Full rows only for the open set; the others load when switched to (keeps each page small)
      initialGuests={fullOnlyForSet(guests, requestedSetId)}
      initialSets={sets}
      currentUserRole={userRole}
      editorsList={editors}
      currentUserName={currentUserName}
      currentUserId={profile?.id}
      initialSetId={requestedSetId}
    />
  );
}
