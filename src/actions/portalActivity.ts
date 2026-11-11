'use server';

import { getAdminClient, getPortalCaller, resolveOwnLeadId } from '@/lib/portalAccess';

/**
 * Client activity for the team's notification bell: a client signing in,
 * playing a video, or downloading. Only client logins are recorded.
 */
export type PortalActivityEvent = 'sign_in' | 'play_video' | 'download';
const EVENTS: PortalActivityEvent[] = ['sign_in', 'play_video', 'download'];

export interface PortalActivityItem {
  id: string;
  event: PortalActivityEvent;
  label: string;
  clientId: string;
  company: string;
  createdAt: string;
}

/** Record one client action. Never throws; a failure just means no notification. */
export async function logPortalActivityAction(event: PortalActivityEvent, label = ''): Promise<void> {
  try {
    if (!EVENTS.includes(event)) return;
    const caller = await getPortalCaller();
    if (!caller?.isClient) return;
    const admin = getAdminClient();
    if (!admin) return;
    const clientId = await resolveOwnLeadId();

    // A sign-in counts once per half hour (several tabs or reloads aren't new visits)
    if (event === 'sign_in') {
      const since = new Date(Date.now() - 30 * 60 * 1000).toISOString();
      const { data: recent } = await admin
        .from('portal_activity')
        .select('id')
        .eq('user_id', caller.userId)
        .eq('event', 'sign_in')
        .gte('created_at', since)
        .limit(1);
      if (recent && recent.length) return;
    }

    await admin.from('portal_activity').insert({
      client_id: clientId,
      user_id: caller.userId,
      event,
      label: String(label || '').slice(0, 200),
    });

    // Now and then, clear out anything older than 90 days (keeps the free plan tidy)
    if (Math.random() < 0.02) {
      const cutoff = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
      await admin.from('portal_activity').delete().lt('created_at', cutoff);
    }
  } catch (err) {
    console.warn('portal activity not recorded:', err);
  }
}

/** The latest client activity, for staff only. */
export async function getPortalActivityAction(): Promise<{ items: PortalActivityItem[]; ready: boolean }> {
  try {
    const caller = await getPortalCaller();
    if (!caller?.isStaff) return { items: [], ready: true };
    const admin = getAdminClient();
    if (!admin) return { items: [], ready: false };

    const { data, error } = await admin
      .from('portal_activity')
      .select('id, event, label, client_id, created_at, client:guests(company, name)')
      .order('created_at', { ascending: false })
      .limit(40);
    if (error) return { items: [], ready: false };

    type Row = {
      id: string;
      event: PortalActivityEvent;
      label: string | null;
      client_id: string | null;
      created_at: string;
      client: { company?: string | null; name?: string | null } | null;
    };
    return {
      ready: true,
      items: ((data || []) as Row[]).map((r) => ({
        id: r.id,
        event: r.event,
        label: r.label || '',
        clientId: r.client_id || '',
        company: r.client?.company || r.client?.name || 'A client',
        createdAt: r.created_at,
      })),
    };
  } catch {
    return { items: [], ready: false };
  }
}
