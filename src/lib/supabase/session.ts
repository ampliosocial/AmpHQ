import { cache } from 'react';
import type { User } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';
import { getOrCreateProfile } from '@/lib/profiles';
import type { Profile } from '@/types/crm';

/**
 * One sign-in check per request.
 * The dashboard layout, the page and the data loaders all call this; React's
 * cache() makes them share one Supabase client, one sign-in check and one
 * profile lookup instead of repeating them for each caller.
 *
 * The check uses getClaims(): the sign-in token's signature is verified on the
 * server with the project's signing key (cached), so most pages skip the extra
 * round trip to Supabase that getUser() makes. Projects still on the old shared
 * secret fall back to a server check inside getClaims(), same as before.
 */
export const getSessionContext = cache(async () => {
  const supabase = await createClient();
  let user: User | null = null;
  try {
    const { data, error } = await supabase.auth.getClaims();
    const c = data?.claims;
    if (!error && c?.sub) {
      user = {
        id: c.sub,
        email: typeof c.email === 'string' ? c.email : undefined,
        user_metadata: (c.user_metadata as Record<string, unknown>) || {},
        app_metadata: (c.app_metadata as Record<string, unknown>) || {},
        aud: typeof c.aud === 'string' ? c.aud : 'authenticated',
        role: typeof c.role === 'string' ? c.role : undefined,
        created_at: '',
      } as User;
    }
  } catch (err) {
    console.error('Failed to check sign-in in getSessionContext:', err);
  }

  let profile: Profile | null = null;
  if (user) {
    try {
      profile = await getOrCreateProfile(supabase, user);
    } catch (err) {
      console.error('Failed to resolve profile in getSessionContext:', err);
    }
  }

  return { supabase, user, profile };
});
