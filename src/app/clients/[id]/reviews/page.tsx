import React from 'react';
import { notFound } from 'next/navigation';
import { revalidatePath } from 'next/cache';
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
    const res = await saveClientReviewAction(id, reviewData);
    revalidatePath(`/clients/${id}/reviews`);
    revalidatePath(`/clients/${id}`);
    revalidatePath('/portal/reviews');
    return res;
  };

  const handleEditReview = async (reviewData: Parameters<typeof saveClientReviewAction>[1]) => {
    'use server';
    const res = await saveClientReviewAction(id, reviewData);
    revalidatePath(`/clients/${id}/reviews`);
    revalidatePath(`/clients/${id}`);
    revalidatePath('/portal/reviews');
    return res;
  };

  const handleDeleteReview = async (reviewId: string) => {
    'use server';
    const res = await deleteClientReviewAction(reviewId);
    revalidatePath(`/clients/${id}/reviews`);
    revalidatePath(`/clients/${id}`);
    revalidatePath('/portal/reviews');
    return res;
  };

  return (
    <ReviewsPageClient
      initialReviews={data.reviews}
      companyName={data.companyName}
      clientId={id}
      canManage={true}
      isClientView={false}
      onAddReview={handleAddReview}
      onEditReview={handleEditReview}
      onDeleteReview={handleDeleteReview}
    />
  );
}
