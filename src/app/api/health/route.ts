import { NextResponse } from 'next/server';
import { createClient as createAdminClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

/** Tables the app reads and writes (see the SQL files in /supabase). */
const TABLES = [
  'agencies',
  'profiles',
  'lead_sets',
  'guests',
  'change_requests',
  'oppora_people_filters',
  'team_notifications',
  'portal_activity',
  'portal_projects',
  'portal_reviews',
  'portal_files',
  'portal_content_calendar',
  'portal_message_threads',
  'portal_messages',
  'api_usage',
  'radar_channels',
  'warm_lists',
  'warm_leads',
];

/**
 * Connection check for the deployed app: which Supabase project it points to, whether its auth service
 * answers, and whether each table exists. Yes/no answers only: no keys, no data, no row counts.
 */
export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

  let host = '';
  try {
    host = new URL(url).host;
  } catch {
    host = '';
  }

  const out: Record<string, unknown> = {
    project: host,
    env: { url: Boolean(url), anonKey: Boolean(anon), serviceKey: Boolean(service) },
  };

  if (!host) {
    return NextResponse.json({ ...out, ok: false, note: 'NEXT_PUBLIC_SUPABASE_URL is missing or not a URL.' }, { status: 503 });
  }

  try {
    const res = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: anon }, cache: 'no-store' });
    out.authReachable = res.ok;
    out.authStatus = res.status;
  } catch {
    out.authReachable = false;
  }

  if (service) {
    const admin = createAdminClient(url, service, { auth: { autoRefreshToken: false, persistSession: false } });
    const tables: Record<string, boolean> = {};
    await Promise.all(
      TABLES.map(async (t) => {
        const { error } = await admin.from(t).select('*', { count: 'exact', head: true });
        tables[t] = !error;
      })
    );
    out.tables = tables;
    try {
      const { data, error } = await admin.auth.admin.listUsers({ page: 1, perPage: 1 });
      out.serviceKeyWorks = !error && Boolean(data);
    } catch {
      out.serviceKeyWorks = false;
    }
  }

  // Speed: where the server runs, and how long one round trip to Supabase takes from there (best of 3)
  out.serverRegion = process.env.VERCEL_REGION || 'local';
  const best = async (fn: () => Promise<unknown>) => {
    let min = Infinity;
    for (let i = 0; i < 3; i++) {
      const t = Date.now();
      try {
        await fn();
      } catch {
        // timing only
      }
      min = Math.min(min, Date.now() - t);
    }
    return min;
  };
  out.authRoundTripMs = await best(() => fetch(`${url}/auth/v1/settings`, { headers: { apikey: anon }, cache: 'no-store' }));
  if (service) {
    const admin = createAdminClient(url, service, { auth: { autoRefreshToken: false, persistSession: false } });
    out.dbRoundTripMs = await best(async () => admin.from('agencies').select('id', { count: 'exact', head: true }));
  }
  // Signing keys let the sign-in check run on the server without asking Supabase each time
  try {
    const jwks = await (await fetch(`${url}/auth/v1/.well-known/jwks.json`, { cache: 'no-store' })).json();
    out.jwtSigningKeys = Array.isArray(jwks?.keys) ? jwks.keys.length : 0;
  } catch {
    out.jwtSigningKeys = 'unknown';
  }

  const tables = (out.tables || {}) as Record<string, boolean>;
  out.ok = out.authReachable === true && out.serviceKeyWorks === true && Object.values(tables).every(Boolean);
  return NextResponse.json(out, { status: out.ok ? 200 : 503 });
}
