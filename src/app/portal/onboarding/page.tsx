import React from 'react';
import { getClientPortalDataAction } from '@/actions/portal';
import OnboardingPageClient from '@/components/portal/OnboardingPageClient';

export const dynamic = 'force-dynamic';

export default async function PortalOnboardingPage() {
  const data = await getClientPortalDataAction();

  return (
    <OnboardingPageClient
      initialSteps={data.onboardingSteps}
      companyName={data.companyName}
      clientProfile={data.clientProfile}
    />
  );
}
