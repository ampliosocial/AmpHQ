'use server';

import { createClient } from '@/lib/supabase/server';
import { getOrCreateProfile } from '@/lib/profiles';
import { Guest, YtClassificationResult } from '@/types/crm';
import { resolveChannelId, fetchChannelData, classifyChannel, YoutubeApiError } from '@/lib/youtube/classifier';
import { updateGuestAction } from '@/actions/leads';

const YOUTUBE_API_KEY = process.env.YOUTUBE_API_KEY || process.env.NEXT_PUBLIC_YOUTUBE_API_KEY || '';

/**
 * Classify a single guest's YouTube channel
 */
export async function classifySingleChannelAction(
  guestId: string,
  youtubeUrl: string,
  autoUpdatePotential: boolean = false
): Promise<{
  success: boolean;
  data?: YtClassificationResult;
  updatedGuest?: Guest;
  error?: string;
  /** The API key or quota failed, so every other channel will fail too: stop the batch. */
  fatal?: boolean;
}> {
  if (!YOUTUBE_API_KEY) {
    return { success: false, fatal: true, error: 'YouTube API Key is missing. Please configure YOUTUBE_API_KEY in environment variables.' };
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { success: false, error: 'Unauthorized' };

  const profile = await getOrCreateProfile(supabase, user);
  if (!profile?.agency_id) return { success: false, error: 'No agency found' };

  try {
    const channelId = await resolveChannelId(youtubeUrl, YOUTUBE_API_KEY);
    if (!channelId) {
      return { success: false, error: 'Could not resolve YouTube channel from URL or handle.' };
    }

    const channelData = await fetchChannelData(channelId, YOUTUBE_API_KEY, true);
    const classification = classifyChannel(channelData);

    const patch: Partial<Guest> = {
      yt_classification: classification,
    };

    if (autoUpdatePotential) {
      if (classification.tier === 'A' || classification.tier === 'B') {
        patch.potential = 'good';
      } else if (classification.tier === 'C') {
        patch.potential = 'special_case';
      } else if (classification.verdict === 'other' || classification.verdict === 'shorts_only') {
        patch.potential = 'bad';
      }
    }

    const updateRes = await updateGuestAction(guestId, patch);
    if (!updateRes.success) {
      return { success: false, error: updateRes.error || 'Failed to save classification' };
    }

    return {
      success: true,
      data: classification,
      updatedGuest: updateRes.data,
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: (err as Error)?.message || 'Classification failed',
      fatal: err instanceof YoutubeApiError && err.fatal,
    };
  }
}

/**
 * Batch classify multiple leads by ID with concurrency control
 */
export async function batchClassifyChannelsAction(
  guestTargets: { id: string; youtube: string }[],
  autoUpdatePotential: boolean = false
): Promise<{
  success: boolean;
  results: Array<{ guestId: string; success: boolean; result?: YtClassificationResult; error?: string }>;
  stats: { total: number; successCount: number; failedCount: number; tierA: number; tierB: number; tierC: number };
}> {
  if (!YOUTUBE_API_KEY) {
    return {
      success: false,
      results: [],
      stats: { total: 0, successCount: 0, failedCount: 0, tierA: 0, tierB: 0, tierC: 0 },
    };
  }

  const results: Array<{ guestId: string; success: boolean; result?: YtClassificationResult; error?: string }> = [];
  const stats = { total: guestTargets.length, successCount: 0, failedCount: 0, tierA: 0, tierB: 0, tierC: 0 };

  // Process sequentially or in small chunks of 3 to avoid rate limits
  for (const item of guestTargets) {
    if (!item.youtube || !item.youtube.trim()) {
      results.push({ guestId: item.id, success: false, error: 'No YouTube link' });
      stats.failedCount++;
      continue;
    }

    try {
      const res = await classifySingleChannelAction(item.id, item.youtube, autoUpdatePotential);
      if (res.success && res.data) {
        results.push({ guestId: item.id, success: true, result: res.data });
        stats.successCount++;
        if (res.data.tier === 'A') stats.tierA++;
        else if (res.data.tier === 'B') stats.tierB++;
        else if (res.data.tier === 'C') stats.tierC++;
      } else {
        results.push({ guestId: item.id, success: false, error: res.error });
        stats.failedCount++;
        if (res.fatal) break;
      }
    } catch (err: unknown) {
      results.push({ guestId: item.id, success: false, error: (err as Error)?.message });
      stats.failedCount++;
    }
  }

  return { success: true, results, stats };
}
