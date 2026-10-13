import React from 'react';
import { getClientPortalDataAction } from '@/actions/portal';
import ReviewsPageClient from '@/components/portal/ReviewsPageClient';

export const dynamic = 'force-dynamic';

export default async function PortalReviewsPage() {
  const data = await getClientPortalDataAction();

  return (
    <ReviewsPageClient
      initialReviews={data.reviews}
      companyName={data.companyName}
    />
  );
}
