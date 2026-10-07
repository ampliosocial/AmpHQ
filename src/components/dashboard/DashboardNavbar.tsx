'use client';

import React, { useState, useRef, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { logoutAction } from '@/actions/auth';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faBell,
  faRightFromBracket,
  faUser,
  faBars,
} from '@fortawesome/free-solid-svg-icons';

interface NavbarProps {
  username: string;
  displayName?: string;
  email: string;
  collapsed?: boolean;
  onOpenMobileSidebar?: () => void;
}

export default function DashboardNavbar({
  username,
  displayName,
  email,
  onOpenMobileSidebar,
}: NavbarProps) {
  const pathname = usePathname();
  const [profileOpen, setProfileOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Dynamically resolve display name, username, and email from props
  const resolvedDisplayName = displayName?.trim() || username;
  const formattedEmail = email || `${username}@ampliosocial.art`;

  const handleMouseEnter = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setProfileOpen(true);
  };

  const handleMouseLeave = () => {
    closeTimerRef.current = setTimeout(() => {
      setProfileOpen(false);
    }, 250);
  };

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  // Compute clean page title from pathname
  const getPageTitle = () => {
    if (pathname.includes('/yt-sorting')) return 'YT Sorting';
    if (pathname.includes('/editors')) return 'Editor Pipeline';
    if (pathname.includes('/pipeline')) return 'Lead Pipeline';
    if (pathname.includes('/dashboard')) return 'Dashboard';
    return 'Workspace';
  };

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setProfileOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const navBtnStyle: React.CSSProperties = {
    width: '32px',
    height: '32px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 'var(--radius-md)',
    backgroundColor: 'transparent',
    border: 'none',
    boxShadow: 'none',
    color: 'var(--text-secondary)',
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  };

  return (
    <header
      className="w-full flex-none flex items-center justify-between border-b transition-colors z-20"
      style={{
        height: '54px',
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
        color: 'var(--text-primary)',
        paddingLeft: 'var(--space-4)',
        paddingRight: 'var(--space-4)',
      }}
    >
      {/* 1. Left: Mobile Hamburger & Dynamic Page Title */}
      <div className="flex items-center gap-2 sm:gap-3">
        {onOpenMobileSidebar && (
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            className="md:hidden p-1.5 rounded-[var(--radius-md)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] cursor-pointer flex items-center justify-center"
            title="Open Menu"
          >
            <FontAwesomeIcon icon={faBars} className="w-4 h-4" />
          </button>
        )}
        <h1
          style={{
            fontSize: 'var(--text-sm)',
            fontWeight: 'var(--font-bold)',
            color: 'var(--text-primary)',
            letterSpacing: '-0.01em',
          }}
        >
          {getPageTitle()}
        </h1>
      </div>

      {/* 2. Right: Actions */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Action Cluster: Notification -> Profile */}
        <div className="flex items-center" style={{ gap: 'var(--space-1)' }}>
          {/* 1. Notification Button */}
          <button
            type="button"
            className="relative w-8 h-8 rounded-[var(--radius-md)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-all cursor-pointer"
            title="Notifications"
          >
            <FontAwesomeIcon icon={faBell} className="w-3.5 h-3.5" />
            <span
              className="absolute rounded-full"
              style={{
                top: '6px',
                right: '6px',
                width: '5px',
                height: '5px',
                backgroundColor: 'var(--color-primary)',
              }}
            />
          </button>

          {/* 2. Profile Button & Minimal Popover Card */}
          <div
            className="relative"
            ref={dropdownRef}
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
          >
            <button
              type="button"
              onClick={() => {
                if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
                setProfileOpen(!profileOpen);
              }}
              style={{
                ...navBtnStyle,
                ...(profileOpen ? { backgroundColor: 'var(--bg-surface-hover)', color: 'var(--text-primary)' } : {}),
              }}
              className="hover:text-[var(--text-primary)] cursor-pointer"
              title={`Profile (@${username})`}
            >
              <FontAwesomeIcon icon={faUser} className="w-3.5 h-3.5" />
            </button>

            {/* Profile Dropdown Menu Card (with invisible hover bridge) */}
            {profileOpen && (
              <div className="absolute right-0 top-full pt-1.5 z-50">
                <div
                  className="border animate-in fade-in zoom-in-95 duration-100"
                  style={{
                    width: '13.5rem',
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    borderRadius: 'var(--radius-lg)',
                    padding: 'var(--space-1)',
                  }}
                >
                  {/* Display Name, Username & Email Header */}
                  <div
                    className="border-b flex flex-col gap-0.5"
                    style={{
                      padding: 'var(--space-2) var(--space-3)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <p
                      className="truncate font-bold text-xs"
                      style={{
                        color: 'var(--text-primary)',
                      }}
                    >
                      {resolvedDisplayName}
                    </p>
                    <p
                      className="truncate text-[11px] font-medium"
                      style={{
                        color: 'var(--color-primary)',
                      }}
                    >
                      @{username}
                    </p>
                    <p
                      className="truncate text-[10.5px]"
                      style={{
                        color: 'var(--text-muted)',
                      }}
                    >
                      {formattedEmail}
                    </p>
                  </div>

                  {/* Logout Button */}
                  <div style={{ paddingTop: 'var(--space-1)' }}>
                    <form action={logoutAction}>
                      <button
                        type="submit"
                        className="w-full flex items-center transition-colors cursor-pointer"
                        style={{
                          gap: 'var(--space-2)',
                          padding: 'var(--space-2) var(--space-3)',
                          borderRadius: 'var(--radius-sm)',
                          fontSize: 'var(--text-xs)',
                          fontWeight: 'var(--font-semibold)',
                          color: '#ef4444',
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.08)';
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.backgroundColor = 'transparent';
                        }}
                      >
                        <FontAwesomeIcon icon={faRightFromBracket} className="w-3.5 h-3.5" />
                        <span>Log out</span>
                      </button>
                    </form>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
