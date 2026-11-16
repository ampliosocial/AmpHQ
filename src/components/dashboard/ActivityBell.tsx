'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { SFIcon, sfBell } from '@/components/icons';
import { getPortalActivityAction, type PortalActivityItem } from '@/actions/portalActivity';
import { getTeamNotificationsAction, type TeamNotificationItem } from '@/actions/teamNotifications';

/**
 * Bell in the team's top bar: a client signed in, played a video, or
 * downloaded something; and team notifications such as "Akarsh gave you
 * access to <set>". Checks every 45 seconds while the tab is open and
 * visible (a tiny request), and on opening. "Seen" is remembered per browser.
 */
type BellItem =
  | ({ source: 'client' } & PortalActivityItem)
  | ({ source: 'team' } & TeamNotificationItem);

const TEAM_DOT: Record<TeamNotificationItem['kind'], string> = {
  access_received: '#b7791f',
  access_given: '#6b7280',
};
const SEEN_KEY = 'amphq:activity-seen-at';
const POLL_MS = 120000;

const WHAT: Record<PortalActivityItem['event'], { verb: string; dot: string }> = {
  sign_in: { verb: 'signed in to the portal', dot: '#3f6875' },
  play_video: { verb: 'played', dot: '#d64541' },
  download: { verb: 'downloaded', dot: '#2f7a52' },
};

function ago(iso: string) {
  const s = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? 'yesterday' : `${d} days ago`;
}

export default function ActivityBell() {
  const [items, setItems] = useState<BellItem[]>([]);
  const [ready, setReady] = useState(true);
  const [teamReady, setTeamReady] = useState(true);
  const [open, setOpen] = useState(false);
  // Read once on the client; the badge only appears after the first load, so server and browser HTML match
  const [seenAt, setSeenAt] = useState(() => {
    if (typeof window === 'undefined') return 0;
    try {
      return Number(localStorage.getItem(SEEN_KEY)) || 0;
    } catch {
      return 0;
    }
  });
  const ref = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try {
      const [client, team] = await Promise.all([getPortalActivityAction(), getTeamNotificationsAction()]);
      const merged: BellItem[] = [
        ...client.items.map((i) => ({ ...i, source: 'client' as const })),
        ...team.items.map((i) => ({ ...i, source: 'team' as const })),
      ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setItems(merged.slice(0, 50));
      setReady(client.ready);
      setTeamReady(team.ready);
    } catch {
      // keep what we have
    }
  }, []);

  useEffect(() => {
    const tick = () => document.visibilityState === 'visible' && load();
    const first = setTimeout(load, 0);
    const id = setInterval(tick, POLL_MS);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearTimeout(first);
      clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [load]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  const unread = items.filter((i) => new Date(i.createdAt).getTime() > seenAt).length;

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next) {
      load();
      const now = Date.now();
      setSeenAt(now);
      try {
        localStorage.setItem(SEEN_KEY, String(now));
      } catch {
        // ignore
      }
    }
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={toggle}
        title="Notifications"
        aria-label={unread ? `Notifications, ${unread} new` : 'Notifications'}
        className="relative w-8 h-8 flex items-center justify-center rounded-[var(--small-BorderRadius)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] cursor-pointer transition-colors"
        style={open ? { backgroundColor: 'var(--bg-surface-hover)', color: 'var(--text-primary)' } : undefined}
      >
        <SFIcon icon={sfBell} className="w-3.5 h-3.5" />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#d64541] text-white text-[10px] font-bold leading-4 text-center">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full pt-1.5 z-50">
          <div
            className="material border shadow-lg animate-in fade-in zoom-in-95 duration-150 w-[340px] max-h-[440px] flex flex-col overflow-hidden"
            style={{ borderColor: 'var(--border-subtle)', borderRadius: 'var(--radius-md, 12px)' }}
          >
            <div className="px-3.5 py-2.5 border-b border-[var(--border-subtle)] flex items-center">
              <b className="text-[13px] text-[var(--text-primary)]">Notifications</b>
              <span className="ml-auto text-[11px] text-[var(--text-muted)]">Access, sign-ins, plays, downloads</span>
            </div>
            <div className="overflow-y-auto">
              {!teamReady && (
                <p className="px-3.5 py-2 text-[11px] text-[var(--text-muted)] border-b border-[var(--border-subtle)]">
                  Run supabase/team_notifications.sql in Supabase to switch on access notifications.
                </p>
              )}
              {!ready && items.length === 0 ? (
                <p className="px-3.5 py-6 text-xs text-[var(--text-muted)] text-center">
                  Run supabase/portal_activity.sql in Supabase to switch this on.
                </p>
              ) : items.length === 0 ? (
                <p className="px-3.5 py-6 text-xs text-[var(--text-muted)] text-center">No notifications yet.</p>
              ) : (
                items.map((i) => {
                  const isNew = new Date(i.createdAt).getTime() > seenAt;
                  const rowClass =
                    'flex gap-2.5 px-3.5 py-2.5 border-b last:border-b-0 border-[var(--border-subtle)] hover:bg-[var(--bg-surface-hover)]';
                  if (i.source === 'team') {
                    const teamBody = (
                      <>
                        <span className="mt-1.5 w-2 h-2 rounded-full shrink-0" style={{ background: TEAM_DOT[i.kind] || '#6b7280' }} />
                        <span className="min-w-0 flex-1">
                          <span className="block text-[12.5px] leading-snug text-[var(--text-primary)]">{i.message}</span>
                          <span className="text-[11px] text-[var(--text-muted)]">{ago(i.createdAt)}</span>
                        </span>
                        {isNew && <span className="mt-1 text-[10px] font-bold text-[#d64541]">NEW</span>}
                      </>
                    );
                    return i.link ? (
                      <Link key={`t-${i.id}`} href={i.link} onClick={() => setOpen(false)} className={rowClass}>
                        {teamBody}
                      </Link>
                    ) : (
                      <div key={`t-${i.id}`} className={rowClass}>
                        {teamBody}
                      </div>
                    );
                  }
                  const w = WHAT[i.event] || WHAT.sign_in;
                  const body = (
                    <>
                      <span className="mt-1.5 w-2 h-2 rounded-full shrink-0" style={{ background: w.dot }} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[12.5px] leading-snug text-[var(--text-primary)]">
                          <b className="font-semibold">{i.company}</b> {w.verb}
                          {i.event !== 'sign_in' && i.label ? <> <b className="font-semibold">{i.label}</b></> : null}
                        </span>
                        <span className="text-[11px] text-[var(--text-muted)]">{ago(i.createdAt)}</span>
                      </span>
                      {isNew && <span className="mt-1 text-[10px] font-bold text-[#d64541]">NEW</span>}
                    </>
                  );
                  return i.clientId ? (
                    <Link
                      key={i.id}
                      href={`/clients/${i.clientId}`}
                      onClick={() => setOpen(false)}
                      className="flex gap-2.5 px-3.5 py-2.5 border-b last:border-b-0 border-[var(--border-subtle)] hover:bg-[var(--bg-surface-hover)]"
                    >
                      {body}
                    </Link>
                  ) : (
                    <div key={i.id} className="flex gap-2.5 px-3.5 py-2.5 border-b last:border-b-0 border-[var(--border-subtle)]">
                      {body}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
