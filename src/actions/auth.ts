'use server';

import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';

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

  redirect('/dashboard');
}

export async function logoutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: 'local' });
  redirect('/login');
}
