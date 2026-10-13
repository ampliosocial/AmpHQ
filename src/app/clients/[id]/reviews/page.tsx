import React from 'react';
import { notFound } from 'next/navigation';
import {
  getClientPortalDataAction,
  saveClientReviewAction,
  deleteClientReviewAction,
} from '@/actions/portal';
import ReviewsPageClient from '@/components/portal/ReviewsPageClient';

interface PageProps {
  params: Promise<{ id: string }>;
}

export const dynamic = 'force-dynamic';

export default async function ClientManagementReviewsPage({ params }: PageProps) {
  const { id } = await params;

  if (!id) {
    notFound();
  }

  const data = await getClientPortalDataAction(id);

  const handleAddReview = async (reviewData: Parameters<typeof saveClientReviewAction>[1]) => {
    'use server';
    await saveClientReviewAction(id, reviewData);
  };

  const handleEditReview = async (reviewData: Parameters<typeof saveClientReviewAction>[1]) => {
    'use server';
    await saveClientReviewAction(id, reviewData);
  };

  const handleDeleteReview = async (reviewId: string) => {
    'use server';
    await deleteClientReviewAction(reviewId);
  };

  return (
    <ReviewsPageClient
      initialReviews={data.reviews}
      companyName={data.companyName}
      clientId={id}
      canManage={true}
      onAddReview={handleAddReview}
      onEditReview={handleEditReview}
      onDeleteReview={handleDeleteReview}
    />
  );
}
