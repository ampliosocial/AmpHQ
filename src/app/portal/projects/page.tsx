import React from 'react';
import {
  getClientPortalDataAction,
  saveClientProjectAction,
  deleteClientProjectAction,
} from '@/actions/portal';
import ProjectsPageClient from '@/components/portal/ProjectsPageClient';

export const dynamic = 'force-dynamic';

export default async function PortalProjectsPage() {
  const data = await getClientPortalDataAction();
  const clientId = (data as unknown as { activeLeadId?: string })?.activeLeadId || '';

  const handleAddProject = async (projData: Parameters<typeof saveClientProjectAction>[1]) => {
    'use server';
    await saveClientProjectAction(clientId, projData);
  };

  const handleEditProject = async (projData: Parameters<typeof saveClientProjectAction>[1]) => {
    'use server';
    await saveClientProjectAction(clientId, projData);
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
      clientId={clientId}
      canManage={true}
      onAddProject={handleAddProject}
      onEditProject={handleEditProject}
      onDeleteProject={handleDeleteProject}
    />
  );
}

