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

interface ClientPortalNavbarProps {
  companyName: string;
  clientName: string;
  clientEmail: string;
  onOpenMobileSidebar: () => void;
}

export default function ClientPortalNavbar({
  companyName,
  clientName,
  clientEmail,
  onOpenMobileSidebar,
}: ClientPortalNavbarProps) {
  const pathname = usePathname();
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
    if (pathname === '/portal') return 'Client Overview';
    if (pathname.includes('/portal/projects')) return 'Projects & Work Tracking';
    if (pathname.includes('/portal/content-calendar')) return 'Content & Publishing Calendar';
    if (pathname.includes('/portal/reviews')) return 'Reviews & Approvals';
    if (pathname.includes('/portal/files')) return 'Files & Deliverables Hub';
    if (pathname.includes('/portal/communication')) return 'Communication & Messages';
    if (pathname.includes('/portal/billing')) return 'Billing & Invoices';
    if (pathname.includes('/portal/onboarding')) return 'Client Onboarding & Scope';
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
      {/* 1. Left: Mobile Hamburger & Dynamic Page Title */}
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
        <h1 className="heading-bold-16 text-[var(--text-primary)]">
          {getPageTitle()}
        </h1>
      </div>

      {/* 2. Right: Action Cluster (Notification -> Profile matching internal portal exactly) */}
      <div className="flex items-center gap-1">
        {/* Notification Button */}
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
                {/* Display Name, Company & Email Header */}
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
    </header>
  );
}
