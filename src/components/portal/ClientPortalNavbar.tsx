'use client';

import React, { useState, useRef, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { logoutAction } from '@/actions/auth';
import Link from 'next/link';
import {
  SFIcon,
  sfLine3Horizontal,
  sfArrowLeft,
  sfBell,
  sfPerson,
  sfArrowRightToLine,
} from '@/components/icons';

import { usePortalLoading } from '@/context/PortalLoadingContext';

interface ClientPortalNavbarProps {
  companyName: string;
  clientName: string;
  clientEmail: string;
  onOpenMobileSidebar: () => void;
  backHref?: string;
  backLabel?: string;
  customTitle?: string;
}

export default function ClientPortalNavbar({
  companyName,
  clientName,
  clientEmail,
  onOpenMobileSidebar,
  backHref,
  backLabel,
  customTitle,
}: ClientPortalNavbarProps) {
  const pathname = usePathname();
  const { isNavigating } = usePortalLoading();
  const [profileOpen, setProfileOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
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
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setProfileOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  const getPageTitle = () => {
    if (customTitle) return customTitle;
    if (pathname === '/portal' || pathname.match(/\/clients\/[^/]+$/)) return 'Client Overview';
    if (pathname.includes('/content-calendar')) return 'Content Calendar';
    if (pathname.includes('/reviews')) return 'Reviews & Approvals';
    if (pathname.includes('/files')) return 'Files & Deliverables Hub';
    if (pathname.includes('/billing')) return 'Billing & Invoices';
    if (pathname.includes('/refer-and-discounts')) return 'Refer & Discounts';
    return 'Client Portal';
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
    transition: 'transform 100ms ease-out, background-color 0.15s ease',
    WebkitTapHighlightColor: 'transparent',
  };

  return (
    <header
      className="w-full flex-none flex items-center justify-between border-b transition-colors z-20 apple-glass-chrome sticky top-0"
      style={{
        height: '48px',
        color: 'var(--text-primary)',
        paddingLeft: 'var(--spacing-2)',
        paddingRight: 'var(--spacing-2)',
      }}
    >
      {/* 1. Left: Mobile Hamburger, Back button & Dynamic Page Title */}
      <div className="flex items-center gap-2 sm:gap-2.5">
        {onOpenMobileSidebar && (
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            className="md:hidden p-1.5 rounded-[var(--small-BorderRadius)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] cursor-pointer flex items-center justify-center"
            title="Open Menu"
          ><SFIcon icon={sfLine3Horizontal} className="w-3.5 h-3.5" /></button>
        )}
        {backHref && (
          <Link
            href={backHref}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-[var(--bg-subtle)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer mr-1"
            title={backLabel || 'Back to Clients'}
          ><SFIcon icon={sfArrowLeft} className="w-3 h-3 text-[var(--text-muted)]" /><span className="hidden sm:inline">{backLabel || 'Clients'}</span>
          </Link>
        )}
        <div className="flex items-center gap-2">
          <h1 className="heading-bold-16 text-[var(--text-primary)]">
            {getPageTitle()}
          </h1>
          {isNavigating && (
            <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[var(--color-primary)]/15 text-[var(--color-primary)] animate-pulse">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-primary)] animate-ping" />
              <span>Updating...</span>
            </div>
          )}
        </div>
      </div>

      {/* 2. Right: Action Cluster (Notification -> Profile matching internal portal exactly) */}
      <div className="flex items-center gap-1">
        {/* Notification Button */}
        <button
          type="button"
          className="relative w-8 h-8 rounded-[var(--small-BorderRadius)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-all cursor-pointer"
          title="Notifications"
        ><SFIcon icon={sfBell} className="w-3.5 h-3.5" /><span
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

        {/* Profile Button & Minimal Popover Card */}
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
            title={`Profile (${clientName})`}
          ><SFIcon icon={sfPerson} className="w-3.5 h-3.5" /></button>

          {/* Profile Dropdown Menu Card (with invisible hover bridge) */}
          {profileOpen && (
            <div className="absolute right-0 top-full pt-1.5 z-50">
              <div
                className="material border animate-in fade-in zoom-in-95 duration-150 shadow-lg"
                style={{
                  width: '14rem',
                  borderColor: 'var(--border-subtle)',
                  borderRadius: 'var(--radius-md, 12px)',
                  padding: 'var(--spacing-0_5)',
                  boxShadow: 'var(--shadow-md)',
                }}
              >
                {/* Display Name, Company & Email Header */}
                <div
                  className="hairline-b flex flex-col gap-0.5"
                  style={{
                    padding: 'var(--spacing-1_5) var(--spacing-2)',
                  }}
                >
                  <p
                    className="truncate font-bold-12"
                    style={{
                      color: 'var(--text-primary)',
                    }}
                  >
                    {clientName}
                  </p>
                  <p
                    className="truncate font-medium-11"
                    style={{
                      color: 'var(--color-primary)',
                    }}
                  >
                    {companyName}
                  </p>
                  <p
                    className="truncate font-regular-11"
                    style={{
                      color: 'var(--text-muted)',
                    }}
                  >
                    {clientEmail}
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
                    ><SFIcon icon={sfArrowRightToLine} className="w-3.5 h-3.5" /><span>Log out</span>
                    </button>
                  </form>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
