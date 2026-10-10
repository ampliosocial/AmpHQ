'use server';

import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';

import { AUTH_DEFAULT_DOMAIN } from '@/lib/constants';

export interface AuthActionResult {
  error?: string;
  success?: boolean;
}

/**
 * Normalizes username input to email format
 */
function normalizeAuthIdentifier(input: string): string {
  const trimmed = input.trim().toLowerCase();
  if (trimmed.includes('@')) {
    return trimmed;
  }
  return `${trimmed}${AUTH_DEFAULT_DOMAIN}`;
}

/**
 * Login Action:
 * - Signs in the user with password on this device.
 * - Stores JWT credentials in device-scoped cookies.
 * - Invalidates cache and redirects to /dashboard.
 */
export async function loginAction(formData: FormData): Promise<AuthActionResult> {
  const identifier = (formData.get('username') as string || '').trim();
  const password = (formData.get('password') as string || '').trim();

  if (!identifier || !password) {
    return { error: 'Username or email and password are required.' };
  }

  let authEmail = identifier.toLowerCase();

  // If user entered a username (no @), look up their email dynamically via admin API
  if (!authEmail.includes('@')) {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (supabaseUrl && serviceRoleKey) {
      const { createClient: createAdminClient } = await import('@supabase/supabase-js');
      const adminClient = createAdminClient(supabaseUrl, serviceRoleKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });

      const { data: { users } } = await adminClient.auth.admin.listUsers();
      const matchedUser = users?.find(
        (u) =>
          u.user_metadata?.username?.toLowerCase() === authEmail ||
          u.email?.toLowerCase().split('@')[0] === authEmail ||
          u.email?.toLowerCase().startsWith(authEmail.replace('_amphq', ''))
      );

      if (matchedUser?.email) {
        authEmail = matchedUser.email;
      } else {
        authEmail = normalizeAuthIdentifier(authEmail);
      }
    } else {
      authEmail = normalizeAuthIdentifier(authEmail);
    }
  }

  const supabase = await createClient();

  const { data: authData, error } = await supabase.auth.signInWithPassword({
    email: authEmail,
    password,
  });

  if (error || !authData.user) {
    return { error: 'Invalid username or password.' };
  }

  // Determine user role to route clients to /portal vs internal to /dashboard
  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', authData.user.id)
    .maybeSingle();

  revalidatePath('/', 'layout');

  if (profile?.role === 'client') {
    redirect('/portal');
  }

  redirect('/dashboard');
}

/**
 * Logout Action:
 * - Completely purges all auth cookies on the local device.
 * - Invokes local-scoped signOut to cleanly tear down local client state without sending global revocation.
 * - Invalidates local Next.js cache and redirects to /login.
 * - All other devices/sessions for this account remain active.
 */
export async function logoutAction() {
  const cookieStore = await cookies();
  const allCookies = cookieStore.getAll();

  // 1. Delete all Supabase auth cookie chunks for this device/browser
  for (const cookie of allCookies) {
    if (
      cookie.name.startsWith('sb-') ||
      cookie.name.includes('auth-token') ||
      cookie.name.includes('supabase')
    ) {
      cookieStore.delete(cookie.name);
    }
  }

  // 2. Perform safe local sign out
  try {
    const supabase = await createClient();
    await supabase.auth.signOut({ scope: 'local' });
  } catch {
    // Ignore any network/remote error on local signOut
  }

  // 3. Invalidate cached layouts across the app on this device
  revalidatePath('/', 'layout');

  // 4. Redirect to login
  redirect('/login');
}
