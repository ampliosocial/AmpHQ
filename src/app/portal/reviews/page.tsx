import { redirect } from 'next/navigation';
import { getPortalCaller } from '@/lib/portalAccess';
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

import { createClient } from '@/lib/supabase/server';
import { getOrCreateProfile } from '@/lib/profiles';

export default async function PortalReviewsPage() {
  // Client logins only get the calendar and downloads
  if ((await getPortalCaller())?.isClient) redirect('/portal/content-calendar');

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const profile = user ? await getOrCreateProfile(supabase, user) : null;
  const userRole = profile?.role || 'agency_owner';
  const isClientRole = userRole === 'client';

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
      canManage={!isClientRole}
      isClientView={isClientRole}
      onAddReview={handleAddReview}
      onEditReview={handleEditReview}
      onDeleteReview={handleDeleteReview}
    />
  );
}
