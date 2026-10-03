'use server';

import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';

export interface AuthActionResult {
  error?: string;
  success?: boolean;
}

const AUTH_DOMAIN = '@feelzfilms.com';

function normalizeAuthIdentifier(input: string): string {
  const trimmed = input.trim().toLowerCase();
  if (trimmed.includes('@')) {
    return trimmed;
  }
  return `${trimmed}${AUTH_DOMAIN}`;
}

export async function loginAction(formData: FormData): Promise<AuthActionResult> {
  const identifier = formData.get('username') as string;
  const password = formData.get('password') as string;

  if (!identifier || !password) {
    return { error: 'Username and password are required.' };
  }

  const authEmail = normalizeAuthIdentifier(identifier);
  const supabase = await createClient();

  const { error } = await supabase.auth.signInWithPassword({
    email: authEmail,
    password,
  });

  if (error) {
    return { error: 'Invalid username or password.' };
  }

  revalidatePath('/', 'layout');
  redirect('/dashboard');
}

export async function logoutAction() {
  const cookieStore = await cookies();
  const allCookies = cookieStore.getAll();

  // Delete all Supabase auth cookie chunks for this device/browser
  for (const cookie of allCookies) {
    if (cookie.name.startsWith('sb-') || cookie.name.includes('auth-token')) {
      cookieStore.delete(cookie.name);
    }
  }

  try {
    const supabase = await createClient();
    await supabase.auth.signOut({ scope: 'local' });
  } catch {
    // Ignore any network/remote error on local signOut
  }

  // Invalidate cached layouts across the app
  revalidatePath('/', 'layout');

  redirect('/login');
}
