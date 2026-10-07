import { Profile } from '@/types/crm';
import { SupabaseClient, User } from '@supabase/supabase-js';
import { cache } from 'react';

/**
 * Helper to ensure a profile exists for the user (cached per request)
 * Placed in src/lib/profiles.ts to decouple auth helpers from 'use server' boundary constraints.
 */
export const getOrCreateProfile = cache(async (supabase: SupabaseClient, user: User): Promise<Profile | null> => {
  try {
    const { data: profile } = await supabase
      .from('profiles')
      .select('id, agency_id, full_name, role, assigned_channels, can_direct_publish, created_at, updated_at')
      .eq('id', user.id)
      .maybeSingle();

    if (profile && profile.agency_id) {
      return profile as Profile;
    }

    // Try finding any existing agency
    let agencyId: string | null = null;
    const { data: existingAgencies } = await supabase
      .from('agencies')
      .select('id')
      .limit(1);

    if (existingAgencies && existingAgencies.length > 0) {
      agencyId = existingAgencies[0].id;
    } else {
      const { data: newAgency, error: agencyErr } = await supabase
        .from('agencies')
        .insert([{ name: 'AmpHQ' }])
        .select('id')
        .single();
      if (agencyErr) {
        console.error('Agency insert error:', agencyErr);
      }
      agencyId = newAgency?.id || null;
    }

    if (!agencyId) {
      return null;
    }

    // Extract display name dynamically from Supabase user metadata or email
    const rawFullName = (user.user_metadata?.full_name || user.user_metadata?.name || '').trim();
    const fallbackName = user.email ? user.email.split('@')[0] : 'User';
    const displayName = rawFullName || fallbackName;

    // Upsert profile
    const { data: upsertedProfile, error: upsertErr } = await supabase
      .from('profiles')
      .upsert({
        id: user.id,
        agency_id: agencyId,
        full_name: displayName,
        role: 'agency_owner',
        can_direct_publish: true,
      })
      .select('id, agency_id, full_name, role, assigned_channels, can_direct_publish, created_at, updated_at')
      .single();

    if (upsertErr) {
      console.error('Profile upsert error message:', upsertErr.message);
    }

    return (upsertedProfile as Profile) || null;
  } catch (e) {
    console.error('getOrCreateProfile exception:', e);
    return null;
  }
});
