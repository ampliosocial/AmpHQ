'use server';

import { getPortalCaller } from '@/lib/portalAccess';
import { getYoutubeUsageToday } from '@/lib/youtube/quota';

/** YouTube Data API units used today (Pacific time) and the daily limit, for the team's sidebar. */
export async function getYoutubeQuotaAction(): Promise<{ used: number; limit: number; ready: boolean }> {
  try {
    const caller = await getPortalCaller();
    if (!caller?.isStaff) return { used: 0, limit: 0, ready: false };
    return await getYoutubeUsageToday();
  } catch {
    return { used: 0, limit: 0, ready: false };
  }
}
