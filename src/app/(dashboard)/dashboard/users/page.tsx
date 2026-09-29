import React from 'react';
import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { getUsersListAction } from '@/actions/users';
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

  const { success, users, currentUserRole, error } = await getUsersListAction();

  if (!success || !currentUserRole || (currentUserRole !== 'super_admin' && currentUserRole !== 'agency_owner')) {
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
