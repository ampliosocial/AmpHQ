import React from 'react';
import { notFound } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import {
  getClientPortalDataAction,
  saveClientFileAction,
  deleteClientFileAction,
} from '@/actions/portal';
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

  const handleAddFile = async (fileData: Parameters<typeof saveClientFileAction>[1]) => {
    'use server';
    const res = await saveClientFileAction(id, fileData);
    revalidatePath(`/clients/${id}/files`);
    revalidatePath(`/clients/${id}`);
    revalidatePath('/portal/files');
    return res;
  };

  const handleEditFile = async (fileData: Parameters<typeof saveClientFileAction>[1]) => {
    'use server';
    const res = await saveClientFileAction(id, fileData);
    revalidatePath(`/clients/${id}/files`);
    revalidatePath(`/clients/${id}`);
    revalidatePath('/portal/files');
    return res;
  };

  const handleDeleteFile = async (fileId: string) => {
    'use server';
    const res = await deleteClientFileAction(fileId);
    revalidatePath(`/clients/${id}/files`);
    revalidatePath(`/clients/${id}`);
    revalidatePath('/portal/files');
    return res;
  };

  return (
    <FilesPageClient
      initialFiles={data.files}
      companyName={data.companyName}
      initialFileId={initialFileId}
      clientId={id}
      canManage={true}
      onAddFile={handleAddFile}
      onEditFile={handleEditFile}
      onDeleteFile={handleDeleteFile}
    />
  );
}

