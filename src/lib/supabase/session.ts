import { cache } from 'react';
import type { User } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';
import { getOrCreateProfile } from '@/lib/profiles';
import type { Profile } from '@/types/crm';

/**
 * One sign-in check per request.
 * The dashboard layout, the page and the data loaders all call this; React's
 * cache() makes them share one Supabase client, one auth.getUser() round trip
 * and one profile lookup instead of repeating them for each caller.
 */
export const getSessionContext = cache(async () => {
  const supabase = await createClient();
  let user: User | null = null;
  try {
    const { data } = await supabase.auth.getUser();
    user = data.user;
  } catch (err) {
    console.error('Failed to get user in getSessionContext:', err);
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
