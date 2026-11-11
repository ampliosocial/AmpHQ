'use client';

import { logPortalActivityAction, type PortalActivityEvent } from '@/actions/portalActivity';

/**
 * Tell the team about a client action (sign in, video play, download).
 * Only runs inside a client's own portal (PortalActivityTracker switches it
 * on), and never waits: the click is not slowed down.
 */
let enabled = false;
export const enableClientTracking = () => {
  enabled = true;
};

export function track(event: PortalActivityEvent, label = '') {
  if (!enabled) return;
  logPortalActivityAction(event, label).catch(() => {});
}
