import React from 'react';
import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { getUsersListAction } from '@/actions/users';
import { getOrCreateProfile } from '@/lib/profiles';
import UserManagementView from '@/components/users/UserManagementView';

export const dynamic = 'force-dynamic';

export default async function UsersPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const profile = await getOrCreateProfile(supabase, user);

  if (!profile || (profile.role !== 'super_admin' && profile.role !== 'agency_owner')) {
    redirect('/dashboard');
  }

  const { success, users, currentUserRole } = await getUsersListAction(profile);

  if (!success || !currentUserRole) {
    redirect('/dashboard');
  }

  return (
    <UserManagementView
      initialUsers={users || []}
      currentUserRole={currentUserRole}
      currentUserId={user.id}
    />
  );
}
