import React from 'react';
import { notFound } from 'next/navigation';
import { getClientPortalDataAction } from '@/actions/portal';
import FilesPageClient from '@/components/portal/FilesPageClient';

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ fileId?: string; id?: string }>;
}

export const dynamic = 'force-dynamic';

export default async function ClientManagementFilesPage({
  params,
  searchParams,
}: PageProps) {
  const { id } = await params;

  if (!id) {
    notFound();
  }

  const resolvedParams = searchParams ? await searchParams : {};
  const initialFileId = resolvedParams.fileId || resolvedParams.id;
  const data = await getClientPortalDataAction(id);

  return (
    <FilesPageClient
      initialFiles={data.files}
      companyName={data.companyName}
      initialFileId={initialFileId}
    />
  );
}
