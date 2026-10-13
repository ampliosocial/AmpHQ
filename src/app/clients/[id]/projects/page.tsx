import React from 'react';
import { notFound } from 'next/navigation';
import {
  getClientPortalDataAction,
  saveClientProjectAction,
  deleteClientProjectAction,
} from '@/actions/portal';
import ProjectsPageClient from '@/components/portal/ProjectsPageClient';

interface PageProps {
  params: Promise<{ id: string }>;
}

export const dynamic = 'force-dynamic';

export default async function ClientManagementProjectsPage({ params }: PageProps) {
  const { id } = await params;

  if (!id) {
    notFound();
  }

  const data = await getClientPortalDataAction(id);

  // Server actions bounded to this client id
  const handleAddProject = async (projData: Parameters<typeof saveClientProjectAction>[1]) => {
    'use server';
    await saveClientProjectAction(id, projData);
  };

  const handleEditProject = async (projData: Parameters<typeof saveClientProjectAction>[1]) => {
    'use server';
    await saveClientProjectAction(id, projData);
  };

  const handleDeleteProject = async (projectId: string) => {
    'use server';
    await deleteClientProjectAction(projectId);
  };

  return (
    <ProjectsPageClient
      initialProjects={data.projects}
      companyName={data.companyName}
      clientProfile={data.clientProfile}
      clientId={id}
      canManage={true}
      onAddProject={handleAddProject}
      onEditProject={handleEditProject}
      onDeleteProject={handleDeleteProject}
    />
  );
}
