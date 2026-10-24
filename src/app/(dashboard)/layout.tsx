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
  let user = null;
  try {
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser();
    user = authUser;
  } catch (err) {
    console.error('Failed to get user in DashboardLayout:', err);
  }

  if (!user) {
    redirect('/login');
  }

  let profile = null;
  try {
    profile = await getOrCreateProfile(supabase, user);
  } catch (err) {
    console.error('Failed to resolve profile in DashboardLayout:', err);
  }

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
