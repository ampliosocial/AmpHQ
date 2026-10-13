import React from 'react';
import { getClientPortalDataAction } from '@/actions/portal';
import ProjectsPageClient from '@/components/portal/ProjectsPageClient';

export const dynamic = 'force-dynamic';

export default async function PortalProjectsPage() {
  const data = await getClientPortalDataAction();

  return (
    <ProjectsPageClient
      initialProjects={data.projects}
      companyName={data.companyName}
      clientProfile={data.clientProfile}
    />
  );
}
