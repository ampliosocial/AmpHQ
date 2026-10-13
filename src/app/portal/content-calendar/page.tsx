import React from 'react';
import { getClientPortalDataAction } from '@/actions/portal';
import ContentCalendarPageClient from '@/components/portal/ContentCalendarPageClient';

export const dynamic = 'force-dynamic';

export default async function PortalContentCalendarPage() {
  const data = await getClientPortalDataAction();

  return (
    <ContentCalendarPageClient
      initialContent={data.contentCalendar || []}
      companyName={data.companyName}
      availableFiles={data.files || []}
    />
  );
}
