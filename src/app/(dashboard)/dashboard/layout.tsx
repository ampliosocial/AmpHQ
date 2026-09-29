import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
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

  const rawEmail = user.email || 'user@feelzfilms.internal';
  const username = rawEmail.includes('@') ? rawEmail.split('@')[0] : rawEmail;

  return (
    <DashboardClientLayout username={username} email={rawEmail}>
      {children}
    </DashboardClientLayout>
  );
}
