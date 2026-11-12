import { getAdminClient } from '@/lib/portalAccess';

/**
 * Team notifications for the bell (table public.team_notifications).
 *
 * Not a 'use server' file on purpose: writing notifications must only happen
 * from server code that has already checked who is allowed to do what.
 */

export type TeamNotificationKind = 'access_received' | 'access_given';

/** The user ids in `next` that were not in `prev` (people who just got access). */
export function newlyAdded(prev: string[], next: string[]): string[] {
  const before = new Set(prev);
  return Array.from(new Set(next)).filter((id) => id && !before.has(id));
}

/** "Vaibhav", "Vaibhav and Kashish", "Vaibhav, Kashish and Akarsh". */
export function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] || '';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/**
 * Tell each person who was just given access to a set, and tell the person who
 * gave it. Never throws: a failure only means no notification.
 */
export async function notifySetAccessGranted(opts: {
  actorId: string;
  actorName: string;
  setId: string;
  setName: string;
  addedUserIds: string[];
}): Promise<void> {
  try {
    const added = opts.addedUserIds.filter((id) => id && id !== opts.actorId);
    if (added.length === 0) return;
    const admin = getAdminClient();
    if (!admin) return;

    const { data: people } = await admin.from('profiles').select('id, full_name').in('id', added);
    const nameOf = new Map<string, string>(
      ((people || []) as { id: string; full_name: string | null }[]).map((p) => [p.id, (p.full_name || '').trim()])
    );
    const names = added.map((id) => nameOf.get(id) || 'a team member');
    const setLabel = opts.setName.trim() || 'a lead set';
    const link = `/pipeline?set=${opts.setId}`;
    const actor = opts.actorName.trim() || 'A team member';

    const rows = [
      ...added.map((id) => ({
        user_id: id,
        actor_id: opts.actorId,
        kind: 'access_received' as TeamNotificationKind,
        message: `${actor} gave you access to "${setLabel}"`,
        link,
      })),
      {
        user_id: opts.actorId,
        actor_id: opts.actorId,
        kind: 'access_given' as TeamNotificationKind,
        message: `You have given access to ${joinNames(names)} on "${setLabel}"`,
        link,
      },
    ];
    const { error } = await admin.from('team_notifications').insert(rows);
    if (error) console.warn('team notifications not saved:', error.message);

    // Now and then, clear out anything older than 90 days
    if (Math.random() < 0.02) {
      const cutoff = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
      await admin.from('team_notifications').delete().lt('created_at', cutoff);
    }
  } catch (err) {
    console.warn('team notifications not saved:', err);
  }
}
