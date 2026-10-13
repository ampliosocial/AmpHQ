import React from 'react';
import {
  getClientPortalDataAction,
  saveClientReviewAction,
  deleteClientReviewAction,
} from '@/actions/portal';
import ReviewsPageClient from '@/components/portal/ReviewsPageClient';

export const dynamic = 'force-dynamic';

export default async function PortalReviewsPage() {
  const data = await getClientPortalDataAction();
  const clientId = data.activeLeadId || '';

  const handleAddReview = async (reviewData: Parameters<typeof saveClientReviewAction>[1]) => {
    'use server';
    await saveClientReviewAction(clientId, reviewData);
  };

  const handleEditReview = async (reviewData: Parameters<typeof saveClientReviewAction>[1]) => {
    'use server';
    await saveClientReviewAction(clientId, reviewData);
  };

  const handleDeleteReview = async (reviewId: string) => {
    'use server';
    await deleteClientReviewAction(reviewId);
  };

  return (
    <ReviewsPageClient
      initialReviews={data.reviews}
      companyName={data.companyName}
      clientId={clientId}
      canManage={true}
      onAddReview={handleAddReview}
      onEditReview={handleEditReview}
      onDeleteReview={handleDeleteReview}
    />
  );
}
