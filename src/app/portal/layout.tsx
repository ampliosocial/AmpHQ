import React from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getOrCreateProfile } from '@/lib/profiles';
import { getClientPortalDataAction } from '@/actions/portal';
import ClientPortalClientLayout from '@/components/portal/ClientPortalClientLayout';

export default async function ClientPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const profile = await getOrCreateProfile(supabase, user);
  const portalData = await getClientPortalDataAction();

  const companyName = portalData.companyName || profile?.full_name || 'Client Account';
  const clientName = portalData.clientName || profile?.full_name || 'Partner';
  const clientEmail = portalData.clientEmail || user.email || 'client@ampliosocial.art';

  return (
    <ClientPortalClientLayout
      companyName={companyName}
      clientName={clientName}
      clientEmail={clientEmail}
      navCounts={portalData.navCounts}
      clientMode={profile?.role === 'client'}
    >
      {children}
    </ClientPortalClientLayout>
  );
}
