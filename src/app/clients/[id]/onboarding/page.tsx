import React from 'react';
import { notFound } from 'next/navigation';
import { getClientPortalDataAction } from '@/actions/portal';
import OnboardingPageClient from '@/components/portal/OnboardingPageClient';

interface PageProps {
  params: Promise<{ id: string }>;
}

export const dynamic = 'force-dynamic';

export default async function ClientManagementOnboardingPage({ params }: PageProps) {
  const { id } = await params;

  if (!id) {
    notFound();
  }

  const data = await getClientPortalDataAction(id);

  return (
    <OnboardingPageClient
      initialSteps={data.onboardingSteps}
      companyName={data.companyName}
      clientProfile={data.clientProfile}
    />
  );
}
