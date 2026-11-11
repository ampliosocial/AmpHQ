'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import SignInLoader from '@/components/auth/SignInLoader';

/**
 * Opening ampliosocial.art shows the Amplio loader straight away (this page is
 * static, so it is served instantly even when the server is waking up), then
 * moves on to the Dashboard. Signed-out visitors are sent to /login by the
 * proxy on /dashboard, and clients are sent to /portal by the dashboard
 * layout, exactly as before.
 */
export default function RootPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/dashboard');
  }, [router]);

  return <SignInLoader />;
}
