import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { getOrCreateProfile } from '@/lib/profiles';
import DashboardClientLayout from '@/components/dashboard/DashboardClientLayout';

export default async function DashboardLayout({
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
  const userRole = profile?.role || 'agency_owner';

  if (userRole === 'client') {
    redirect('/portal');
  }

  const rawEmail = user.email || 'user@ampliosocial.art';
  const username = user.user_metadata?.username || (rawEmail.includes('@') ? rawEmail.split('@')[0] : rawEmail);
  const displayName = profile?.full_name || username;
  const canManageUsers = userRole === 'super_admin' || userRole === 'agency_owner';

  return (
    <DashboardClientLayout
      username={username}
      displayName={displayName}
      email={rawEmail}
      userRole={userRole}
      canManageUsers={canManageUsers}
    >
      {children}
    </DashboardClientLayout>
  );
}
