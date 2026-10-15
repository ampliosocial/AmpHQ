import React from 'react';
import type { Metadata } from 'next';
import { getClientPortalDataAction } from '@/actions/portal';
import FilesPageClient from '@/components/portal/FilesPageClient';

export const metadata: Metadata = {
  title: 'Asset Files',
};

export const dynamic = 'force-dynamic';

interface PortalFilesPageProps {
  searchParams?: Promise<{ fileId?: string; id?: string }>;
}

export default async function PortalFilesPage({ searchParams }: PortalFilesPageProps) {
  const resolvedParams = searchParams ? await searchParams : {};
  const initialFileId = resolvedParams.fileId || resolvedParams.id;
  const data = await getClientPortalDataAction();

  return (
    <FilesPageClient
      initialFiles={data.files}
      companyName={data.companyName}
      initialFileId={initialFileId}
    />
  );
}
