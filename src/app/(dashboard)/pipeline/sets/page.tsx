import React from 'react';
import type { Metadata } from 'next';
import { getPipelineInitialDataAction } from '@/actions/guests';
import SetLibraryView from '@/components/pipeline/SetLibraryView';

export const metadata: Metadata = {
  title: 'Outreach Set Library',
};

export const dynamic = 'force-dynamic';

export default async function OutreachSetLibraryPage() {
  const { guests, sets, profile, editors } = await getPipelineInitialDataAction(undefined, 'lead');

  const userRole = profile?.role || 'agency_owner';
  const currentUserName = profile?.full_name?.trim() || '';

  return (
    <SetLibraryView
      initialSets={sets}
      initialGuests={guests}
      pipelineType="lead"
      title="Outreach • Set Library"
      description="Manage, create, and organize prospect sets and email/LinkedIn outreach batches"
      pipelineHref="/pipeline"
      currentUserRole={userRole}
      currentUserName={currentUserName}
      currentUserId={profile?.id}
      editorsList={editors}
    />
  );
}
