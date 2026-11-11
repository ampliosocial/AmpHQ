'use client';

import { useEffect } from 'react';
import { enableClientTracking, track } from '@/lib/portalTrack';

/**
 * Mounted only in a client's own portal. Switches on activity reporting and
 * records "signed in" once per browser session (the server also ignores
 * repeats within half an hour).
 */
export default function PortalActivityTracker() {
  useEffect(() => {
    enableClientTracking();
    try {
      if (sessionStorage.getItem('amp-signin-logged')) return;
      sessionStorage.setItem('amp-signin-logged', '1');
    } catch {
      // private mode: the server-side half-hour check still prevents repeats
    }
    track('sign_in');
  }, []);
  return null;
}
