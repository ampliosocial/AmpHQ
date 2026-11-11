import { cache } from 'react';
import { createClient as createSupabaseAdmin } from '@supabase/supabase-js';
import { getSessionContext } from '@/lib/supabase/session';
import { AUTH_DEFAULT_DOMAIN } from '@/lib/constants';

/**
 * Who may do what in the client portal.
 *
 * The portal's server code uses the service key (it bypasses database rules),
 * so every load and save must first check the caller here:
 *   - staff (agency_owner, super_admin, manager, editor) may manage any client;
 *   - a client login may only read its own client record, approve its own
 *     review cuts and leave feedback on them;
 *   - anyone else gets nothing.
 *
 * Not a 'use server' file on purpose: these helpers must never be callable
 * from the browser.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AdminClient = any;

export const PORTAL_STAFF_ROLES = ['agency_owner', 'super_admin', 'manager', 'editor'];

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: unknown): v is string => typeof v === 'string' && UUID_RE.test(v);

export interface PortalCaller {
  userId: string;
  email: string;
  role: string;
  isStaff: boolean;
  isClient: boolean;
  meta: Record<string, unknown>;
}

export const getAdminClient = cache((): AdminClient | null => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createSupabaseAdmin(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
});

export const getPortalCaller = cache(async (): Promise<PortalCaller | null> => {
  const { user, profile } = await getSessionContext();
  if (!user) return null;
  const role = String(profile?.role || '');
  return {
    userId: user.id,
    email: (user.email || '').toLowerCase(),
    role,
    isStaff: PORTAL_STAFF_ROLES.includes(role),
    isClient: role === 'client',
    meta: (user.user_metadata || {}) as Record<string, unknown>,
  };
});

/** Escape LIKE wildcards so a company name is matched exactly, not as a pattern. */
const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

/**
 * The client record (guests.id) a client login belongs to, or null.
 * Order: the lead id saved on the login when it was created, then an exact
 * company-name match, then an exact email match. Never "any client".
 */
export const resolveOwnLeadId = cache(async (): Promise<string | null> => {
  const caller = await getPortalCaller();
  const admin = getAdminClient();
  if (!caller?.isClient || !admin) return null;

  const metaLead = caller.meta.lead_id;
  if (isUuid(metaLead)) {
    const { data } = await admin.from('guests').select('id').eq('id', metaLead).maybeSingle();
    if (data?.id) return data.id as string;
  }

  const company = String(caller.meta.company || caller.meta.client_company || '').trim();
  if (company) {
    const { data } = await admin
      .from('guests')
      .select('id')
      .ilike('company', escapeLike(company))
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (data?.id) return data.id as string;
  }

  // Logins made from a username get a generated address; only a real one can match a lead's email
  if (caller.email && !caller.email.endsWith(AUTH_DEFAULT_DOMAIN.toLowerCase())) {
    const { data } = await admin
      .from('guests')
      .select('id')
      .ilike('email', escapeLike(caller.email))
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (data?.id) return data.id as string;
  }

  return null;
});

/** For actions only staff may run. */
export async function requirePortalStaff(): Promise<
  { ok: true; admin: AdminClient; caller: PortalCaller } | { ok: false; error: string }
> {
  const caller = await getPortalCaller();
  if (!caller) return { ok: false, error: 'Please sign in again.' };
  if (!caller.isStaff) return { ok: false, error: 'Only the Amplio team can change this.' };
  const admin = getAdminClient();
  if (!admin) return { ok: false, error: 'Server is missing its database key.' };
  return { ok: true, admin, caller };
}

/** Turn a database error into something a person can act on. */
export function describeDbError(error: { code?: string; message?: string } | null | undefined): string {
  if (!error) return 'Unknown database error.';
  const msg = error.message || '';
  if (error.code === '42P01' || error.code === 'PGRST205' || /does not exist|schema cache/i.test(msg)) {
    return "The client portal tables aren't set up in the database yet. Run supabase/portal_fix.sql in Supabase, then try again.";
  }
  if (error.code === 'PGRST204' || /column .* (does not exist|of .* in the schema cache)/i.test(msg)) {
    return 'The client portal tables need updating. Run supabase/portal_fix.sql in Supabase, then try again.';
  }
  return msg || 'Database error.';
}
