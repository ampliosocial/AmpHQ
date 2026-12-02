import { getSessionContext } from '@/lib/supabase/session';
import { getAdminClient, PORTAL_STAFF_ROLES, type AdminClient } from '@/lib/portalAccess';

/**
 * Server-only helpers for YouTube Radar and Warm Leads. Not a 'use server' file on purpose: these must
 * never be callable from the browser. The tables have no database rules, so every caller is checked here
 * first (signed in, staff, own agency) and the service key is used after that.
 */
export async function requireStaff(): Promise<{ admin: AdminClient; agencyId: string; userId: string; role: string }> {
  const { user, profile } = await getSessionContext();
  if (!user) throw new Error('Unauthorized');
  if (!profile?.agency_id) throw new Error('No agency found');
  if (!PORTAL_STAFF_ROLES.includes(String(profile.role || ''))) throw new Error('Permission denied.');
  const admin = getAdminClient();
  if (!admin) throw new Error('The server key is not set up.');
  return { admin, agencyId: profile.agency_id, userId: user.id, role: String(profile.role || '') };
}

/** Postgres "relation does not exist", or PostgREST's "not in the schema cache". */
export const isMissingTable = (e: { code?: string } | null) => Boolean(e && (e.code === '42P01' || e.code === 'PGRST205'));

export type Fail = { success: false; error: string };
export const fail = (err: unknown): Fail => ({ success: false, error: (err as Error)?.message || 'Something went wrong.' });
