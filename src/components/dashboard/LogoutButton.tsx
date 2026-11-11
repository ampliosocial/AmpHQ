'use client';

import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { createClient } from '@/lib/supabase/client';
import SignInLoader from '@/components/auth/SignInLoader';
import { SFIcon, sfArrowRightToLine } from '@/components/icons';

/**
 * Instant sign-out: clears this browser's session directly (no server round
 * trip, so it never waits behind another request), shows the Amplio loader
 * straight away, then opens the login page. Same scope as before: this device
 * only.
 */
export default function LogoutButton({ className, style }: { className?: string; style?: React.CSSProperties }) {
  const [busy, setBusy] = useState(false);

  const handleLogout = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await Promise.race([
        createClient().auth.signOut({ scope: 'local' }),
        new Promise((resolve) => setTimeout(resolve, 2500)),
      ]);
    } catch {
      // ignore: cookies are cleared below either way
    }
    // Belt and braces: remove any Supabase auth cookies left on this device
    document.cookie.split(';').forEach((c) => {
      const name = c.split('=')[0]?.trim();
      if (name && (name.startsWith('sb-') || name.includes('auth-token'))) {
        document.cookie = `${name}=; Max-Age=0; path=/`;
      }
    });
    window.location.assign('/login');
  };

  return (
    <>
      <button
        type="button"
        onClick={handleLogout}
        disabled={busy}
        className={className}
        style={style}
        onMouseEnter={(e) => {
          e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.08)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.backgroundColor = 'transparent';
        }}
      >
        <SFIcon icon={sfArrowRightToLine} className="w-3.5 h-3.5" />
        <span>{busy ? 'Signing out…' : 'Log out'}</span>
      </button>
      {busy && typeof document !== 'undefined' && createPortal(<SignInLoader />, document.body)}
    </>
  );
}
