'use client';

import React, { useState, useRef, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { logoutAction } from '@/actions/auth';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faBell,
  faShareNodes,
  faRightFromBracket,
  faCheck,
  faUser,
  faMagnifyingGlass,
  faBars,
} from '@fortawesome/free-solid-svg-icons';

interface NavbarProps {
  username: string;
  email: string;
  collapsed?: boolean;
  onOpenMobileSidebar?: () => void;
}

export default function DashboardNavbar({
  username,
  email,
  collapsed = false,
  onOpenMobileSidebar,
}: NavbarProps) {
  const pathname = usePathname();
  const [profileOpen, setProfileOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const closeTimerRef = useRef<NodeJS.Timeout | null>(null);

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
    if (pathname.includes('/users')) return 'User & Team Settings';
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

  // Keyboard shortcut (Cmd+K or Ctrl+K) to focus search
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleShare = async () => {
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(window.location.origin);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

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
      className={`fixed top-0 right-0 z-40 flex items-center justify-between border-b transition-all duration-200 ${
        collapsed ? 'md:left-[60px]' : 'md:left-[240px]'
      } left-0`}
      style={{
        height: '52px',
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
        paddingLeft: 'var(--space-4)',
        paddingRight: 'var(--space-4)',
        backdropFilter: 'blur(8px)',
      }}
    >
      {/* 1. Left: Mobile Hamburger & Dynamic Page Title */}
      <div className="flex items-center gap-2 sm:gap-3">
        {onOpenMobileSidebar && (
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            className="md:hidden p-1.5 rounded-[var(--radius-md)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] cursor-pointer flex items-center justify-center"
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

      {/* 2. Center / Right: Search Bar & Actions */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Search Bar */}
        <div
          className="hidden sm:flex items-center transition-all focus-within:ring-1"
          style={{
            height: '32px',
            width: '200px',
            maxWidth: '260px',
            backgroundColor: 'var(--bg-app)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-md)',
            paddingLeft: 'var(--space-3)',
            paddingRight: 'var(--space-2)',
            gap: 'var(--space-2)',
          }}
        >
          <FontAwesomeIcon
            icon={faMagnifyingGlass}
            className="w-3.5 h-3.5 flex-none"
            style={{ color: 'var(--text-muted)' }}
          />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search pipeline..."
            className="w-full bg-transparent text-xs focus:outline-none"
            style={{
              color: 'var(--text-primary)',
              fontFamily: 'inherit',
            }}
          />
          <kbd
            className="hidden md:inline-flex items-center justify-center font-mono select-none"
            style={{
              fontSize: '10px',
              padding: '1px 5px',
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-sm)',
              color: 'var(--text-muted)',
            }}
          >
            ⌘K
          </kbd>
        </div>

        {/* Action Cluster: Notification -> Share -> Profile */}
        <div className="flex items-center" style={{ gap: 'var(--space-1)' }}>
          {/* 1. Notification Button */}
          <button
            type="button"
            style={navBtnStyle}
            className="relative hover:text-[var(--text-primary)]"
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = 'var(--bg-surface-hover)';
              e.currentTarget.style.color = 'var(--text-primary)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = 'transparent';
              e.currentTarget.style.color = 'var(--text-secondary)';
            }}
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

          {/* 2. Share Button */}
          <button
            type="button"
            onClick={handleShare}
            style={navBtnStyle}
            className="hover:text-[var(--text-primary)]"
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = 'var(--bg-surface-hover)';
              e.currentTarget.style.color = 'var(--text-primary)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = 'transparent';
              e.currentTarget.style.color = 'var(--text-secondary)';
            }}
            title={copied ? 'Link Copied!' : 'Share Workspace Link'}
          >
            {copied ? (
              <FontAwesomeIcon icon={faCheck} className="w-3.5 h-3.5" style={{ color: 'var(--color-primary)' }} />
            ) : (
              <FontAwesomeIcon icon={faShareNodes} className="w-3.5 h-3.5" />
            )}
          </button>

          {/* 3. Profile Button & Minimal Popover Card */}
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
                    width: '11rem',
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    borderRadius: 'var(--radius-lg)',
                    boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.15), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
                    padding: 'var(--space-1)',
                  }}
                >
                  {/* Username & Email Header */}
                  <div
                    className="border-b"
                    style={{
                      padding: 'var(--space-2) var(--space-3)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <p
                      className="truncate"
                      style={{
                        fontSize: 'var(--text-xs)',
                        fontWeight: 'var(--font-bold)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      @{username}
                    </p>
                    {email && (
                      <p
                        className="truncate"
                        style={{
                          fontSize: '10px',
                          color: 'var(--text-muted)',
                        }}
                      >
                        {email}
                      </p>
                    )}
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
