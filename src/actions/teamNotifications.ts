'use server';

import { getAdminClient, getPortalCaller } from '@/lib/portalAccess';
import type { TeamNotificationKind } from '@/lib/teamNotifications';

export interface TeamNotificationItem {
  id: string;
  kind: TeamNotificationKind;
  message: string;
  link: string;
  createdAt: string;
}

/** The signed-in person's own notifications (newest first). */
export async function getTeamNotificationsAction(): Promise<{ items: TeamNotificationItem[]; ready: boolean }> {
  try {
    const caller = await getPortalCaller();
    if (!caller) return { items: [], ready: true };
    const admin = getAdminClient();
    if (!admin) return { items: [], ready: false };

    const { data, error } = await admin
      .from('team_notifications')
      .select('id, kind, message, link, created_at')
      .eq('user_id', caller.userId)
      .order('created_at', { ascending: false })
      .limit(40);
    if (error) return { items: [], ready: false };

    type Row = { id: string; kind: TeamNotificationKind; message: string; link: string | null; created_at: string };
    return {
      ready: true,
      items: ((data || []) as Row[]).map((r) => ({
        id: r.id,
        kind: r.kind,
        message: r.message,
        link: r.link || '',
        createdAt: r.created_at,
      })),
    };
  } catch {
    return { items: [], ready: false };
  }
}
