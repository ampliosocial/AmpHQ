import React from 'react';
import type { Metadata } from 'next';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { getOrCreateProfile } from '@/lib/profiles';
import {
  getClientPortalDataAction,
  saveClientFileAction,
  deleteClientFileAction,
} from '@/actions/portal';
import FilesPageClient from '@/components/portal/FilesPageClient';

export const metadata: Metadata = {
  title: 'Asset Files',
};

export const dynamic = 'force-dynamic';

interface PortalFilesPageProps {
  searchParams?: Promise<{ fileId?: string; id?: string }>;
}

export default async function PortalFilesPage({ searchParams }: PortalFilesPageProps) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const profile = user ? await getOrCreateProfile(supabase, user) : null;
  const userRole = profile?.role || 'agency_owner';
  const isClientRole = userRole === 'client';
  const canManage = !isClientRole;

  const resolvedParams = searchParams ? await searchParams : {};
  const initialFileId = resolvedParams.fileId || resolvedParams.id;
  const data = await getClientPortalDataAction();
  const clientId = data.activeLeadId || '';

  const handleAddFile = async (fileData: Parameters<typeof saveClientFileAction>[1]) => {
    'use server';
    if (isClientRole) {
      return { success: false, error: 'Unauthorized: Only internal team can add files.' };
    }
    const res = await saveClientFileAction(clientId, fileData);
    revalidatePath('/portal/files');
    revalidatePath('/portal');
    return res;
  };

  const handleEditFile = async (fileData: Parameters<typeof saveClientFileAction>[1]) => {
    'use server';
    if (isClientRole) {
      return { success: false, error: 'Unauthorized: Only internal team can edit files.' };
    }
    const res = await saveClientFileAction(clientId, fileData);
    revalidatePath('/portal/files');
    revalidatePath('/portal');
    return res;
  };

  const handleDeleteFile = async (fileId: string) => {
    'use server';
    if (isClientRole) {
      return { success: false, error: 'Unauthorized: Only internal team can delete files.' };
    }
    const res = await deleteClientFileAction(fileId);
    revalidatePath('/portal/files');
    revalidatePath('/portal');
    return res;
  };

  return (
    <FilesPageClient
      initialFiles={data.files}
      companyName={data.companyName}
      initialFileId={initialFileId}
      clientId={clientId}
      canManage={canManage}
      onAddFile={canManage ? handleAddFile : undefined}
      onEditFile={canManage ? handleEditFile : undefined}
      onDeleteFile={canManage ? handleDeleteFile : undefined}
    />
  );
}
