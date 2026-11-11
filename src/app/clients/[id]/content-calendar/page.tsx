import { notFound } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import {
  getClientPortalDataAction,
  saveClientCalendarItemAction,
  deleteClientCalendarItemAction,
} from '@/actions/portal';
import ContentCalendarPageClient from '@/components/portal/ContentCalendarPageClient';

interface PageProps {
  params: Promise<{ id: string }>;
}

export const dynamic = 'force-dynamic';

export default async function ClientManagementContentCalendarPage({ params }: PageProps) {
  const { id } = await params;

  if (!id) {
    notFound();
  }

  const data = await getClientPortalDataAction(id);

  const handleAddPost = async (calendarData: Parameters<typeof saveClientCalendarItemAction>[1]) => {
    'use server';
    const result = await saveClientCalendarItemAction(id, calendarData);
    revalidatePath(`/clients/${id}/content-calendar`);
    revalidatePath(`/clients/${id}`);
    revalidatePath('/portal/content-calendar');
    return result;
  };

  const handleEditPost = async (calendarData: Parameters<typeof saveClientCalendarItemAction>[1]) => {
    'use server';
    const result = await saveClientCalendarItemAction(id, calendarData);
    revalidatePath(`/clients/${id}/content-calendar`);
    revalidatePath(`/clients/${id}`);
    revalidatePath('/portal/content-calendar');
    return result;
  };

  const handleDeletePost = async (itemId: string) => {
    'use server';
    const result = await deleteClientCalendarItemAction(itemId);
    revalidatePath(`/clients/${id}/content-calendar`);
    revalidatePath(`/clients/${id}`);
    revalidatePath('/portal/content-calendar');
    return result;
  };

  return (
    <ContentCalendarPageClient
      initialContent={data.contentCalendar || []}
      companyName={data.companyName}
      clientId={id}
      availableFiles={data.files || []}
      canManage={true}
      onAddPost={handleAddPost}
      onEditPost={handleEditPost}
      onDeletePost={handleDeletePost}
    />
  );
}
