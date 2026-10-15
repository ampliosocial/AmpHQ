import type { Metadata } from 'next';
import { revalidatePath } from 'next/cache';
import {
  getClientPortalDataAction,
  saveClientReviewAction,
  deleteClientReviewAction,
} from '@/actions/portal';
import ReviewsPageClient from '@/components/portal/ReviewsPageClient';

export const metadata: Metadata = {
  title: 'Reviews & Approvals',
};

export const dynamic = 'force-dynamic';

export default async function PortalReviewsPage() {
  const data = await getClientPortalDataAction();
  const clientId = data.activeLeadId || '';

  const handleAddReview = async (reviewData: Parameters<typeof saveClientReviewAction>[1]) => {
    'use server';
    const res = await saveClientReviewAction(clientId, reviewData);
    revalidatePath('/portal/reviews');
    revalidatePath('/portal');
    return res;
  };

  const handleEditReview = async (reviewData: Parameters<typeof saveClientReviewAction>[1]) => {
    'use server';
    const res = await saveClientReviewAction(clientId, reviewData);
    revalidatePath('/portal/reviews');
    revalidatePath('/portal');
    return res;
  };

  const handleDeleteReview = async (reviewId: string) => {
    'use server';
    const res = await deleteClientReviewAction(reviewId);
    revalidatePath('/portal/reviews');
    revalidatePath('/portal');
    return res;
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
