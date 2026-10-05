'use server';

import { createClient } from '@/lib/supabase/server';
import { UserRole, Profile } from '@/types/crm';
import { SupabaseClient } from '@supabase/supabase-js';
import { revalidatePath } from 'next/cache';
import { getOrCreateProfile } from '@/lib/profiles';
import { AUTH_DEFAULT_DOMAIN } from '@/lib/constants';

function normalizeAuthIdentifier(input: string): string {
  const trimmed = input.trim().toLowerCase();
  if (trimmed.includes('@')) {
    return trimmed;
  }
  return `${trimmed}${AUTH_DEFAULT_DOMAIN}`;
}

export interface UserManagementItem {
  id: string;
  email: string;
  username: string;
  full_name: string;
  password?: string;
  role: UserRole;
  agency_id: string;
  can_direct_publish: boolean;
  created_at: string;
}

const ROLE_HIERARCHY: Record<UserRole, number> = {
  super_admin: 4,
  agency_owner: 3,
  manager: 2,
  editor: 2,
  client: 1,
};

/**
 * Get current actor's profile and check permissions
 */
async function getActorProfile(supabase: SupabaseClient) {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();

  return profile as Profile | null;
}

/**
 * List all users within the actor's agency (Super Admin / Agency Owner only)
 */
export async function getUsersListAction(preloadedProfile?: Profile | null): Promise<{
  success: boolean;
  users?: UserManagementItem[];
  currentUserRole?: UserRole;
  error?: string;
}> {
  try {
    const supabase = await createClient();
    let actor = preloadedProfile;

    if (!actor) {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        return { success: false, error: 'Unauthorized' };
      }

      actor = await getOrCreateProfile(supabase, user);
    }

    if (!actor) {
      return { success: false, error: 'Unauthorized' };
    }

    if (actor.role !== 'super_admin' && actor.role !== 'agency_owner') {
      return { success: false, error: 'Access restricted to administrators and owners.' };
    }

    // Fetch profiles in the same agency (use admin client if available to ensure complete visibility)
    let userItems: UserManagementItem[] = [];

    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (serviceRoleKey) {
      const { createClient: createAdminClient } = await import('@supabase/supabase-js');
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co';
      const adminClient = createAdminClient(supabaseUrl, serviceRoleKey);

      // 1. Concurrently fetch all profiles and all auth users
      let profQuery = adminClient.from('profiles').select('*');
      if (actor.role !== 'super_admin') {
        profQuery = profQuery.eq('agency_id', actor.agency_id);
      }

      const [profilesRes, authUsersRes] = await Promise.all([
        profQuery.order('created_at', { ascending: false }),
        adminClient.auth.admin.listUsers({ page: 1, perPage: 1000 }),
      ]);

      if (profilesRes.error) {
        return { success: false, error: profilesRes.error.message };
      }

      const profiles = profilesRes.data || [];
      const allAuthUsers = authUsersRes.data?.users || [];

      const profileMap = new Map<string, Profile>();
      profiles.forEach((p: Profile) => profileMap.set(p.id, p));

      // Collect missing profiles and bulk upsert concurrently if any missing
      const missingProfilesToInsert: Array<Record<string, unknown>> = [];

      for (const aUser of allAuthUsers) {
        const userAgencyId = (aUser.user_metadata?.agency_id as string) || actor.agency_id;

        if (actor.role !== 'super_admin' && userAgencyId !== actor.agency_id) {
          continue;
        }

        let prof = profileMap.get(aUser.id);
        if (!prof) {
          const metaName = aUser.user_metadata?.full_name || aUser.email?.split('@')[0] || 'Member';
          const metaRole: UserRole = (aUser.user_metadata?.role as UserRole) || 'editor';
          const newProf = {
            id: aUser.id,
            agency_id: userAgencyId,
            full_name: metaName,
            role: metaRole,
            can_direct_publish: metaRole === 'super_admin' || metaRole === 'agency_owner',
            updated_at: new Date().toISOString(),
          };
          missingProfilesToInsert.push(newProf);
          prof = {
            ...newProf,
            assigned_channels: [],
            created_at: aUser.created_at || new Date().toISOString(),
          };
          profileMap.set(aUser.id, prof);
        }
      }

      if (missingProfilesToInsert.length > 0) {
        // Fire-and-forget or batch upsert without sequential loop
        adminClient.from('profiles').upsert(missingProfilesToInsert).then(() => {});
      }

      const userAuthMap = new Map<string, { id: string; email?: string; user_metadata?: Record<string, unknown> }>();
      allAuthUsers.forEach((u) => userAuthMap.set(u.id, u as { id: string; email?: string; user_metadata?: Record<string, unknown> }));

      userItems = Array.from(profileMap.values()).map((p: Profile) => {
        const authUser = userAuthMap.get(p.id);
        const username =
          (typeof authUser?.user_metadata?.username === 'string' ? authUser.user_metadata.username : null) ||
          (authUser?.email ? authUser.email.split('@')[0] : null) ||
          (p.full_name?.includes('@') ? p.full_name.split('@')[0] : p.full_name);
        const rawEmail = authUser?.email || (username ? `${username}${AUTH_DEFAULT_DOMAIN}` : p.full_name);
        const pwd =
          (typeof authUser?.user_metadata?.initial_password === 'string' ? authUser.user_metadata.initial_password : null) ||
          (typeof authUser?.user_metadata?.password === 'string' ? authUser.user_metadata.password : undefined);

        return {
          id: p.id,
          email: rawEmail,
          username,
          full_name: p.full_name,
          password: pwd,
          role: p.role,
          agency_id: p.agency_id,
          can_direct_publish: p.can_direct_publish,
          created_at: p.created_at,
        };
      });
    } else {
      let query = supabase.from('profiles').select('*');
      if (actor.role !== 'super_admin') {
        query = query.eq('agency_id', actor.agency_id);
      }
      const { data: profiles, error: pErr } = await query.order('created_at', { ascending: false });
      if (pErr) {
        return { success: false, error: pErr.message };
      }

      userItems = (profiles || []).map((p: Profile) => {
        const rawEmail = p.full_name.includes('@') ? p.full_name : `${p.full_name.toLowerCase().replace(/\s+/g, '')}${AUTH_DEFAULT_DOMAIN}`;
        const username = p.full_name.includes('@') ? p.full_name.split('@')[0] : p.full_name;

        return {
          id: p.id,
          email: rawEmail,
          username,
          full_name: p.full_name,
          role: p.role,
          agency_id: p.agency_id,
          can_direct_publish: p.can_direct_publish,
          created_at: p.created_at,
        };
      });
    }

    return {
      success: true,
      users: userItems,
      currentUserRole: actor.role,
    };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Failed to list users.';
    return { success: false, error: errorMsg };
  }
}

/**
 * Create a new user (Supabase Auth + Profile)
 */
export async function createUserAction(data: {
  username: string;
  password: string;
  fullName?: string;
  role: UserRole;
}): Promise<{ success: boolean; error?: string; user?: UserManagementItem }> {
  try {
    const supabase = await createClient();
    const actor = await getActorProfile(supabase);

    if (!actor) {
      return { success: false, error: 'Unauthorized' };
    }

    if (actor.role !== 'super_admin' && actor.role !== 'agency_owner') {
      return { success: false, error: 'Permission denied.' };
    }

    // Role hierarchy validation: can only assign roles equal to or below actor's role
    const actorLevel = ROLE_HIERARCHY[actor.role] || 0;
    const targetLevel = ROLE_HIERARCHY[data.role] || 0;
    if (targetLevel > actorLevel) {
      return { success: false, error: `You cannot assign the role "${data.role}" above your own role level.` };
    }

    if (!data.username.trim()) {
      return { success: false, error: 'Username is required.' };
    }
    if (!data.password || data.password.length < 6) {
      return { success: false, error: 'Password must be at least 6 characters.' };
    }

    const authEmail = normalizeAuthIdentifier(data.username);
    const fullName = data.fullName?.trim() || data.username.trim();

    let newUserId: string;

    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (serviceRoleKey) {
      const { createClient: createAdminClient } = await import('@supabase/supabase-js');
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co';
      const adminClient = createAdminClient(supabaseUrl, serviceRoleKey);

      const { data: adminAuthData, error: adminAuthErr } = await adminClient.auth.admin.createUser({
        email: authEmail,
        password: data.password,
        email_confirm: true,
        user_metadata: {
          full_name: fullName,
          username: data.username.trim(),
          initial_password: data.password,
          agency_id: actor.agency_id,
        },
      });

      if (adminAuthErr) {
        // If user already exists in Supabase Auth (e.g. from previous failed attempt before RLS fix)
        if (adminAuthErr.message?.toLowerCase().includes('already been registered') || adminAuthErr.message?.toLowerCase().includes('already registered')) {
          const { data: usersData } = await adminClient.auth.admin.listUsers();
          const existingUser = usersData?.users?.find(
            (u) => u.email?.toLowerCase() === authEmail.toLowerCase()
          );
          if (existingUser) {
            newUserId = existingUser.id;
            // Update password & metadata for the recovered user
            await adminClient.auth.admin.updateUserById(newUserId, {
              password: data.password,
              email_confirm: true,
              user_metadata: {
                full_name: fullName,
                username: data.username.trim(),
                initial_password: data.password,
                agency_id: actor.agency_id,
              },
            });
          } else {
            return { success: false, error: adminAuthErr.message };
          }
        } else {
          return { success: false, error: adminAuthErr.message };
        }
      } else if (!adminAuthData?.user) {
        return { success: false, error: 'Failed to create auth user.' };
      } else {
        newUserId = adminAuthData.user.id;
      }
    } else {
      // Fallback: Create auth user with supabase.auth.signUp
      const { data: authData, error: authErr } = await supabase.auth.signUp({
        email: authEmail,
        password: data.password,
        options: {
          data: {
            full_name: fullName,
            username: data.username.trim(),
            agency_id: actor.agency_id,
          },
        },
      });

      if (authErr) {
        return { success: false, error: authErr.message };
      }

      if (!authData.user) {
        return { success: false, error: 'Failed to create user.' };
      }

      newUserId = authData.user.id;
    }

    // 2. Upsert profile with selected role and agency (use admin client to bypass RLS)
    const profilePayload = {
      id: newUserId,
      agency_id: actor.agency_id,
      full_name: fullName,
      role: data.role,
      can_direct_publish: data.role === 'super_admin' || data.role === 'agency_owner',
      updated_at: new Date().toISOString(),
    };

    let profErr = null;
    if (serviceRoleKey) {
      const { createClient: createAdminClient } = await import('@supabase/supabase-js');
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co';
      const adminClient = createAdminClient(supabaseUrl, serviceRoleKey);
      const { error } = await adminClient.from('profiles').upsert(profilePayload);
      profErr = error;
    } else {
      const { error } = await supabase.from('profiles').upsert(profilePayload);
      profErr = error;
    }

    if (profErr) {
      return { success: false, error: 'User created in auth, but profile update failed: ' + profErr.message };
    }

    revalidatePath('/dashboard/users');
    return {
      success: true,
      user: {
        id: newUserId,
        email: authEmail,
        username: data.username.trim(),
        full_name: fullName,
        password: data.password,
        role: data.role,
        agency_id: actor.agency_id,
        can_direct_publish: data.role === 'super_admin' || data.role === 'agency_owner',
        created_at: new Date().toISOString(),
      },
    };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'An unexpected error occurred.';
    return { success: false, error: errorMsg };
  }
}

/**
 * Update an existing user's role or display name
 */
export async function updateUserAction(data: {
  userId: string;
  username?: string;
  fullName?: string;
  password?: string;
  role?: UserRole;
}): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createClient();
    const actor = await getActorProfile(supabase);

    if (!actor) {
      return { success: false, error: 'Unauthorized' };
    }

    if (actor.role !== 'super_admin' && actor.role !== 'agency_owner') {
      return { success: false, error: 'Permission denied.' };
    }

    // Fetch target user profile
    const { data: targetProfile, error: tErr } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', data.userId)
      .single();

    if (tErr || !targetProfile) {
      return { success: false, error: 'User not found.' };
    }

    const actorLevel = ROLE_HIERARCHY[actor.role] || 0;
    const currentTargetLevel = ROLE_HIERARCHY[targetProfile.role as UserRole] || 0;

    // Can only edit users whose role is below or equal (cannot edit users higher than self)
    if (currentTargetLevel > actorLevel) {
      return { success: false, error: 'You cannot edit a user with a higher role than yours.' };
    }

    if (data.role) {
      const newRoleLevel = ROLE_HIERARCHY[data.role] || 0;
      if (newRoleLevel > actorLevel) {
        return { success: false, error: `You cannot promote a user to "${data.role}" above your own role level.` };
      }
    }

    if (data.password && data.password.length < 6) {
      return { success: false, error: 'Password must be at least 6 characters.' };
    }

    // Try service role key if available for auth updates (password or email)
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (serviceRoleKey && (data.password || data.username || data.fullName)) {
      const { createClient: createAdminClient } = await import('@supabase/supabase-js');
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co';
      const adminClient = createAdminClient(supabaseUrl, serviceRoleKey);

      // Fetch existing user auth data to preserve existing user_metadata
      const { data: authUserData } = await adminClient.auth.admin.getUserById(data.userId);
      const existingMeta = (authUserData?.user?.user_metadata || {}) as Record<string, unknown>;

      const authUpdatePayload: { password?: string; email?: string; user_metadata?: Record<string, unknown> } = {};
      const userMetaUpdates: Record<string, unknown> = { ...existingMeta };

      if (data.password) {
        authUpdatePayload.password = data.password;
        userMetaUpdates.initial_password = data.password;
      }
      if (data.username) {
        authUpdatePayload.email = normalizeAuthIdentifier(data.username);
        userMetaUpdates.username = data.username.trim();
      }
      if (data.fullName) {
        userMetaUpdates.full_name = data.fullName.trim();
      }

      authUpdatePayload.user_metadata = userMetaUpdates;

      const { error: adminAuthErr } = await adminClient.auth.admin.updateUserById(
        data.userId,
        authUpdatePayload
      );

      if (adminAuthErr) {
        return { success: false, error: `Auth update failed: ${adminAuthErr.message}` };
      }
    }

    const updates: Partial<Profile> = {
      updated_at: new Date().toISOString(),
    };
    if (data.fullName !== undefined) updates.full_name = data.fullName.trim();
    if (data.role !== undefined) {
      updates.role = data.role;
      updates.can_direct_publish = data.role === 'super_admin' || data.role === 'agency_owner';
    }

    let uErr = null;
    if (serviceRoleKey) {
      const { createClient: createAdminClient } = await import('@supabase/supabase-js');
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co';
      const adminClient = createAdminClient(supabaseUrl, serviceRoleKey);
      const { error } = await adminClient
        .from('profiles')
        .update(updates)
        .eq('id', data.userId);
      uErr = error;
    } else {
      const { error } = await supabase
        .from('profiles')
        .update(updates)
        .eq('id', data.userId);
      uErr = error;
    }

    if (uErr) {
      return { success: false, error: uErr.message };
    }

    revalidatePath('/dashboard/users');
    return { success: true };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Failed to update user.';
    return { success: false, error: errorMsg };
  }
}

/**
 * Remove/Delete a user profile and access
 */
export async function deleteUserAction(userId: string): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createClient();
    const actor = await getActorProfile(supabase);

    if (!actor) {
      return { success: false, error: 'Unauthorized' };
    }

    if (actor.role !== 'super_admin' && actor.role !== 'agency_owner') {
      return { success: false, error: 'Permission denied.' };
    }

    if (actor.id === userId) {
      return { success: false, error: 'You cannot delete your own account.' };
    }

    // Fetch target user profile
    const { data: targetProfile, error: tErr } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (tErr || !targetProfile) {
      return { success: false, error: 'User not found.' };
    }

    const actorLevel = ROLE_HIERARCHY[actor.role] || 0;
    const targetLevel = ROLE_HIERARCHY[targetProfile.role as UserRole] || 0;

    // Can only delete users below or equal to current role
    if (targetLevel > actorLevel) {
      return { success: false, error: 'You cannot delete a user with a higher role than yours.' };
    }

    // Delete profile from profiles table
    const { error: delErr } = await supabase
      .from('profiles')
      .delete()
      .eq('id', userId);

    if (delErr) {
      return { success: false, error: delErr.message };
    }

    // Delete from Supabase Auth if service role key is available
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (serviceRoleKey) {
      const { createClient: createAdminClient } = await import('@supabase/supabase-js');
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co';
      const adminClient = createAdminClient(supabaseUrl, serviceRoleKey);
      await adminClient.auth.admin.deleteUser(userId);
    }

    revalidatePath('/dashboard/users');
    return { success: true };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Failed to remove user.';
    return { success: false, error: errorMsg };
  }
}
