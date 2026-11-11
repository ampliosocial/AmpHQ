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

  // If user entered a username (no @), look up their email dynamically via profiles table first
  if (!authEmail.includes('@')) {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (supabaseUrl && serviceRoleKey) {
      const { createClient: createAdminClient } = await import('@supabase/supabase-js');
      const adminClient = createAdminClient(supabaseUrl, serviceRoleKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });

      // Quick lookup from profiles table
      const { data: matchedProfile } = await adminClient
        .from('profiles')
        .select('id, full_name')
        .ilike('full_name', authEmail)
        .limit(1)
        .maybeSingle();

      if (matchedProfile?.id) {
        const { data: userRecord } = await adminClient.auth.admin.getUserById(matchedProfile.id);
        if (userRecord?.user?.email) {
          authEmail = userRecord.user.email;
        } else {
          authEmail = normalizeAuthIdentifier(authEmail);
        }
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

/**
 * Get Client User credentials for a specific company/lead
 */
export async function getClientUserCredentialsAction(companyName: string): Promise<{
  exists: boolean;
  username: string;
  password?: string;
  userId?: string;
  error?: string;
}> {
  // Authorization check: only authenticated staff can inspect client user credentials
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return { exists: false, username: '', error: 'Unauthorized: authentication required' };
  }

  const { data: callerProfile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();

  const callerRole = callerProfile?.role;
  if (callerRole === 'client') {
    return { exists: false, username: '', error: 'Forbidden: insufficient permissions' };
  }

  if (!companyName || !companyName.trim()) {
    return { exists: false, username: '', error: 'Company name is required' };
  }

  const cleanCompany = companyName.trim();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    return { exists: false, username: '', error: 'Service role key not configured' };
  }

  try {
    const { createClient: createAdminClient } = await import('@supabase/supabase-js');
    const adminClient = createAdminClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: { users }, error } = await adminClient.auth.admin.listUsers();
    if (error) {
      return { exists: false, username: '', error: error.message };
    }

    const matchedUser = users?.find(
      (u) =>
        u.user_metadata?.company?.toLowerCase() === cleanCompany.toLowerCase() ||
        u.user_metadata?.client_company?.toLowerCase() === cleanCompany.toLowerCase()
    );

    if (matchedUser) {
      const username =
        matchedUser.user_metadata?.username ||
        matchedUser.email?.split('@')[0] ||
        '';
      // Passwords are never stored or shown again; set a new one to share it.
      return {
        exists: true,
        username,
        userId: matchedUser.id,
      };
    }

    // Default username generation suggestion
    const defaultUsername = cleanCompany
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_|_$/g, '');

    return {
      exists: false,
      username: defaultUsername,
    };
  } catch (err: unknown) {
    return { exists: false, username: '', error: (err as Error)?.message || 'Failed to fetch client credentials' };
  }
}

/**
 * Create or update Client User in the client portal
 */
export async function saveClientUserCredentialsAction({
  companyName,
  username,
  password,
  userId,
  leadId,
}: {
  companyName: string;
  username: string;
  password?: string;
  userId?: string;
  leadId?: string;
}): Promise<{ success: boolean; username?: string; password?: string; userId?: string; error?: string }> {
  // Authorization check: only authenticated staff (agency_owner or super_admin) can create/update client credentials
  const supabase = await createClient();
  const { data: { user: currentUser } } = await supabase.auth.getUser();
  if (!currentUser) {
    return { success: false, error: 'Unauthorized: authentication required' };
  }

  const { data: callerProfile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', currentUser.id)
    .maybeSingle();

  const callerRole = callerProfile?.role;
  if (callerRole === 'client') {
    return { success: false, error: 'Forbidden: insufficient permissions' };
  }

  const cleanCompany = companyName.trim();
  const cleanUsername = username.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
  // Links the login to exactly one client record, so the portal never has to guess by name
  const cleanLeadId = leadId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(leadId) ? leadId : '';

  if (!cleanCompany) {
    return { success: false, error: 'Company name is required.' };
  }
  if (!cleanUsername) {
    return { success: false, error: 'Valid username is required.' };
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    return { success: false, error: 'Supabase admin credentials not configured.' };
  }

  const { createClient: createAdminClient } = await import('@supabase/supabase-js');
  const adminClient = createAdminClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // Resolve current active agency
  let agencyId = '';

  if (currentUser) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('agency_id')
      .eq('id', currentUser.id)
      .maybeSingle();
    agencyId = profile?.agency_id || '';
  }

  if (!agencyId) {
    const { data: defaultAgency } = await adminClient.from('agencies').select('id').limit(1).maybeSingle();
    agencyId = defaultAgency?.id || '';
  }

  try {
    const targetEmail = `${cleanUsername}${AUTH_DEFAULT_DOMAIN}`;

    // If userId provided or existing user found by company or email
    let existingUserId = userId;

    if (!existingUserId) {
      const { data: { users } } = await adminClient.auth.admin.listUsers();
      const matched = users?.find(
        (u) =>
          u.user_metadata?.company?.toLowerCase() === cleanCompany.toLowerCase() ||
          u.user_metadata?.client_company?.toLowerCase() === cleanCompany.toLowerCase() ||
          u.user_metadata?.username?.toLowerCase() === cleanUsername ||
          u.email?.toLowerCase() === targetEmail.toLowerCase()
      );
      if (matched) {
        existingUserId = matched.id;
      }
    }

    if (existingUserId) {
      // Update existing client user
      const updatePayload: {
        email: string;
        user_metadata: Record<string, unknown>;
        password?: string;
      } = {
        email: targetEmail,
        user_metadata: {
          username: cleanUsername,
          full_name: cleanCompany,
          company: cleanCompany,
          client_company: cleanCompany,
          role: 'client',
          agency_id: agencyId,
          ...(cleanLeadId ? { lead_id: cleanLeadId } : {}),
          // Remove any password saved in readable form by earlier versions
          initial_password: null,
        },
      };

      if (password && password.trim()) {
        updatePayload.password = password.trim();
      }

      const { error: updateError } = await adminClient.auth.admin.updateUserById(
        existingUserId,
        updatePayload
      );

      if (updateError) {
        return { success: false, error: updateError.message };
      }

      // Sync role in profiles table
      await adminClient.from('profiles').upsert({
        id: existingUserId,
        agency_id: agencyId,
        full_name: cleanCompany,
        role: 'client',
        can_direct_publish: false,
        updated_at: new Date().toISOString(),
      });

      return {
        success: true,
        username: cleanUsername,
        password: password ? password.trim() : '',
        userId: existingUserId,
      };
    } else {
      // Create new client user
      if (!password || !password.trim()) {
        return { success: false, error: 'Password is required to create a new client user.' };
      }

      const { data: newUser, error: createError } = await adminClient.auth.admin.createUser({
        email: targetEmail,
        password: password.trim(),
        email_confirm: true,
        user_metadata: {
          username: cleanUsername,
          full_name: cleanCompany,
          company: cleanCompany,
          client_company: cleanCompany,
          role: 'client',
          agency_id: agencyId,
          ...(cleanLeadId ? { lead_id: cleanLeadId } : {}),
        },
      });

      if (createError || !newUser?.user) {
        return { success: false, error: createError?.message || 'Failed to create client user.' };
      }

      // Ensure profile role is 'client' and linked to agency
      await adminClient.from('profiles').upsert({
        id: newUser.user.id,
        agency_id: agencyId,
        full_name: cleanCompany,
        role: 'client',
        can_direct_publish: false,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });

      return {
        success: true,
        username: cleanUsername,
        password: password.trim(),
        userId: newUser.user.id,
      };
    }
  } catch (err: unknown) {
    return { success: false, error: (err as Error)?.message || 'Failed to save client credentials.' };
  }
}

