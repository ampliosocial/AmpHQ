import React from 'react';
import type { Metadata } from 'next';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { getOrCreateProfile } from '@/lib/profiles';
import {
  getClientPortalDataAction,
  saveClientCalendarItemAction,
  deleteClientCalendarItemAction,
} from '@/actions/portal';
import ContentCalendarPageClient from '@/components/portal/ContentCalendarPageClient';
import ClientCalendarView from '@/components/portal/ClientCalendarView';

export const metadata: Metadata = {
  title: 'Content Calendar',
};

// Calendar needs to be fresh for publishing schedules - keep dynamic
export const dynamic = 'force-dynamic';

export default async function PortalContentCalendarPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const profile = user ? await getOrCreateProfile(supabase, user) : null;
  const userRole = profile?.role || 'agency_owner';
  const isClientRole = userRole === 'client';
  const canManage = !isClientRole;

  const data = await getClientPortalDataAction();
  const clientId = data.activeLeadId || '';

  const handleAddPost = async (calendarData: Parameters<typeof saveClientCalendarItemAction>[1]) => {
    'use server';
    if (isClientRole) {
      return { success: false, error: 'Unauthorized' };
    }
    const result = await saveClientCalendarItemAction(clientId, calendarData);
    revalidatePath('/portal/content-calendar');
    revalidatePath('/portal');
    return result;
  };

  const handleEditPost = async (calendarData: Parameters<typeof saveClientCalendarItemAction>[1]) => {
    'use server';
    if (isClientRole) {
      return { success: false, error: 'Unauthorized' };
    }
    const result = await saveClientCalendarItemAction(clientId, calendarData);
    revalidatePath('/portal/content-calendar');
    revalidatePath('/portal');
    return result;
  };

  const handleDeletePost = async (itemId: string) => {
    'use server';
    if (isClientRole) {
      return { success: false, error: 'Unauthorized' };
    }
    const result = await deleteClientCalendarItemAction(itemId);
    revalidatePath('/portal/content-calendar');
    revalidatePath('/portal');
    return result;
  };

  if (isClientRole) {
    return <ClientCalendarView items={data.contentCalendar || []} files={data.files || []} />;
  }

  return (
    <ContentCalendarPageClient
      initialContent={data.contentCalendar || []}
      companyName={data.companyName}
      clientId={clientId}
      availableFiles={data.files || []}
      canManage={canManage}
      onAddPost={canManage ? handleAddPost : undefined}
      onEditPost={canManage ? handleEditPost : undefined}
      onDeletePost={canManage ? handleDeletePost : undefined}
    />
  );
}
