import React from 'react';
import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getOrCreateProfile } from '@/lib/profiles';
import { getClientPortalDataAction } from '@/actions/portal';
import type { Metadata } from 'next';
import ClientPortalClientLayout from '@/components/portal/ClientPortalClientLayout';

export const metadata: Metadata = {
  title: 'Client Workspace',
};

interface LayoutProps {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}

export const dynamic = 'force-dynamic';

export default async function ClientManagementLayout({
  children,
  params,
}: LayoutProps) {
  const { id } = await params;

  if (!id) {
    notFound();
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const profile = await getOrCreateProfile(supabase, user);
  const userRole = profile?.role || 'agency_owner';

  // Enforce internal team access: client role cannot manage other clients
  if (userRole === 'client') {
    redirect('/portal');
  }

  // Fetch client-specific data dynamically
  const portalData = await getClientPortalDataAction(id);

  const companyName = portalData.companyName || 'Client Portal';
  const clientName = portalData.clientName || 'Client';
  const clientEmail = portalData.clientEmail || 'client@ampliosocial.art';

  return (
    <ClientPortalClientLayout
      companyName={companyName}
      clientName={clientName}
      clientEmail={clientEmail}
      navCounts={portalData.navCounts}
      basePath={`/clients/${id}`}
      backHref="/dashboard"
      backLabel="Pipeline"
    >
      {children}
    </ClientPortalClientLayout>
  );
}
