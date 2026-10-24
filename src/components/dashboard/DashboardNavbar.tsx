'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { logoutAction } from '@/actions/auth';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faBell,
  faRightFromBracket,
  faUser,
  faBars,
  faArrowLeft,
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

  // Active set name tracking for breadcrumbs (e.g., YT Sorting / Set Name)
  const [activeSetName, setActiveSetName] = useState<string>('');

  useEffect(() => {
    const updateActiveSetName = () => {
      try {
        if (typeof window === 'undefined') return;
        let storageKey = '';
        if (pathname.includes('/yt-sorting')) {
          storageKey = 'amphq_yt_sorting_selected_set_id_name';
        } else if (pathname.includes('/editors')) {
          storageKey = 'amphq_editor_selected_set_id_name';
        } else if (pathname.includes('/clients/leads')) {
          storageKey = 'amphq_client_selected_set_id_name';
        } else if (pathname.includes('/pipeline')) {
          storageKey = 'amphq_selected_set_id_name';
        }

        if (storageKey) {
          const stored = localStorage.getItem(storageKey);
          setActiveSetName(stored || '');
        } else {
          setActiveSetName('');
        }
      } catch {
        setActiveSetName('');
      }
    };

    updateActiveSetName();
    window.addEventListener('storage', updateActiveSetName);
    window.addEventListener('amphq_storage_change', updateActiveSetName);
    window.addEventListener('popstate', updateActiveSetName);
    return () => {
      window.removeEventListener('storage', updateActiveSetName);
      window.removeEventListener('amphq_storage_change', updateActiveSetName);
      window.removeEventListener('popstate', updateActiveSetName);
    };
  }, [pathname]);

  // Compute clean page title from pathname
  const getPageTitle = () => {
    if (pathname.includes('/yt-sorting/sets')) return 'Sorting Library';
    if (pathname.includes('/yt-sorting')) return 'YT Sorting';
    if (pathname.includes('/editors')) return 'Editor Pipeline';
    if (pathname.includes('/pipeline/sets')) return 'Lead Sets';
    if (pathname.includes('/pipeline')) return 'Lead Pipeline';
    if (pathname.includes('/clients/users')) return 'Active Users';
    if (pathname.includes('/clients')) return 'Client Leads';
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
        height: '48px',
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
        color: 'var(--text-primary)',
        paddingLeft: 'var(--spacing-2)',
        paddingRight: 'var(--spacing-2)',
      }}
    >
      {/* 1. Left: Mobile Hamburger, Back to Library Button & Dynamic Page Title with Breadcrumb */}
      <div className="flex items-center gap-2 sm:gap-2.5">
        {onOpenMobileSidebar && (
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            className="md:hidden p-1.5 rounded-[var(--small-BorderRadius)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] cursor-pointer flex items-center justify-center"
            title="Open Menu"
          >
            <FontAwesomeIcon icon={faBars} className="w-3.5 h-3.5" />
          </button>
        )}

        {/* Back to Lead Sets button: ONLY show when inside the lead pipeline page (/pipeline) */}
        {pathname === '/pipeline' && (
          <Link
            href="/pipeline/sets"
            className="flex items-center gap-1.5 px-2 py-1 rounded-[var(--radius-sm)] border text-xs font-semibold transition-all hover:bg-[var(--bg-surface-hover)] active:scale-95 cursor-pointer text-[var(--text-secondary)] hover:text-[var(--text-primary)] mr-0.5"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-subtle)',
            }}
            title="Back to Lead Sets"
          >
            <FontAwesomeIcon icon={faArrowLeft} className="w-3 h-3" />
            <span className="hidden sm:inline">Lead Sets</span>
          </Link>
        )}

        {/* Back to Sorting Library button: ONLY show when inside the YT sorting page (/yt-sorting) */}
        {pathname === '/yt-sorting' && (
          <Link
            href="/yt-sorting/sets"
            className="flex items-center gap-1.5 px-2 py-1 rounded-[var(--radius-sm)] border text-xs font-semibold transition-all hover:bg-[var(--bg-surface-hover)] active:scale-95 cursor-pointer text-[var(--text-secondary)] hover:text-[var(--text-primary)] mr-0.5"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-subtle)',
            }}
            title="Back to Sorting Library"
          >
            <FontAwesomeIcon icon={faArrowLeft} className="w-3 h-3" />
            <span className="hidden sm:inline">Sorting Library</span>
          </Link>
        )}

        <div className="flex items-center gap-1.5">
          <h1 className="heading-bold-16 text-[var(--text-primary)]">
            {getPageTitle()}
          </h1>
          {activeSetName && !pathname.includes('/sets') && (
            <>
              <span className="text-[var(--text-muted)] text-[13px] font-medium select-none">/</span>
              <span className="text-[13px] font-semibold text-[var(--text-secondary)] tracking-tight whitespace-nowrap">
                {activeSetName}
              </span>
            </>
          )}
        </div>
      </div>

      {/* 2. Right: Actions */}
      <div className="flex items-center gap-2">
        {/* Action Cluster: Notification -> Profile */}
        <div className="flex items-center gap-1">
          {/* 1. Notification Button */}
          <button
            type="button"
            className="relative w-8 h-8 rounded-[var(--small-BorderRadius)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-all cursor-pointer"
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
                borderRadius: 'var(--small-BorderRadius)',
                ...(profileOpen ? { backgroundColor: 'var(--bg-surface-hover)', color: 'var(--text-primary)' } : {}),
              }}
              className="hover:text-[var(--text-primary)] cursor-pointer"
              title={`Profile (@${username})`}
            >
              <FontAwesomeIcon icon={faUser} className="w-3.5 h-3.5" />
            </button>

            {/* Profile Dropdown Menu Card (with invisible hover bridge) */}
            {profileOpen && (
              <div className="absolute right-0 top-full pt-1 z-50">
                <div
                  className="border animate-in fade-in zoom-in-95 duration-100 shadow-md"
                  style={{
                    width: '14rem',
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    borderRadius: 'var(--medium-BorderRadius)',
                    padding: 'var(--spacing-0_5)',
                  }}
                >
                  {/* Display Name, Username & Email Header */}
                  <div
                    className="border-b flex flex-col gap-0.5"
                    style={{
                      padding: 'var(--spacing-1_5) var(--spacing-2)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <p
                      className="truncate font-bold-12"
                      style={{
                        color: 'var(--text-primary)',
                      }}
                    >
                      {resolvedDisplayName}
                    </p>
                    <p
                      className="truncate font-medium-11"
                      style={{
                        color: 'var(--color-primary)',
                      }}
                    >
                      @{username}
                    </p>
                    <p
                      className="truncate font-regular-11"
                      style={{
                        color: 'var(--text-muted)',
                      }}
                    >
                      {formattedEmail}
                    </p>
                  </div>

                  {/* Logout Button */}
                  <div style={{ paddingTop: 'var(--spacing-0_5)' }}>
                    <form action={logoutAction}>
                      <button
                        type="submit"
                        className="w-full flex items-center transition-colors cursor-pointer font-medium-12"
                        style={{
                          gap: 'var(--spacing-1)',
                          padding: 'var(--spacing-1) var(--spacing-2)',
                          borderRadius: 'var(--small-BorderRadius)',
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
