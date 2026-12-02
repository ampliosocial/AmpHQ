'use client';

import ThemeToggle from '@/components/dashboard/ThemeToggle';
import OpporaCredits from '@/components/dashboard/OpporaCredits';
import {
  sfDotRadiowavesLeftAndRight,
  sfFlame,
  SFIcon,
  sfChartBar,
  sfChartBarXaxis,
  sfFolderFill,
  sfFolderBadgePlus,
  sfGrid,
  sfPerson2,
  sfPaperplane,
  sfPersonBadgeCheckmark,
  sfPersonBadgeCheckmarkFill,
  sfChevronDown,
  sfChevronLeft,
  sfLine3Horizontal
} from '@/components/icons';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { APP_CONFIG } from '@/lib/constants';
import { Logo } from '@/components/ui/Logo';

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
  mobileOpen?: boolean;
  onMobileClose?: () => void;
  canManageUsers?: boolean;
}

/** The Client group (Leads, Active Users) is kept in the code but hidden from the sidebar. */
const SHOW_CLIENT_SECTION = false;

export default function DashboardSidebar({
  collapsed,
  onToggle,
  mobileOpen = false,
  onMobileClose,
  canManageUsers = false,
}: SidebarProps) {
  const pathname = usePathname();

  const isYtSortingSetLibraryActive = pathname === '/yt-sorting/sets';
  const isPipelineSetLibraryActive = pathname === '/pipeline/sets';

  const isPipelineActive = pathname === '/pipeline' && !isPipelineSetLibraryActive;
  const isOutboxActive = pathname.startsWith('/radar/outbox');
  const isOutreachActive = isPipelineActive || isPipelineSetLibraryActive || isOutboxActive;
  // Radar: YouTube Radar -> Warm -> Contacts
  const isRadarActive = pathname === '/radar';
  // Warm Leads lists (opened from Warm) count as Warm in the sidebar
  const isWarmActive = pathname === '/radar/warm' || pathname.startsWith('/radar/leads');
  const isContactsActive = pathname.startsWith('/radar/contacts');
  const isRadarGroupActive = isRadarActive || isWarmActive || isContactsActive;
  const [radarOpenOverride, setRadarOpenOverride] = useState<boolean | null>(null);
  const radarOpen = radarOpenOverride ?? true;
  // Accordion open/close state for Outreach menu
  const [outreachOpenOverride, setOutreachOpenOverride] = useState<boolean | null>(null);
  const outreachOpen = outreachOpenOverride ?? (isOutreachActive ? true : true);

  const isYtSortingActive = pathname === '/yt-sorting' && !isYtSortingSetLibraryActive;
  const isClassifyActive = isYtSortingActive || isYtSortingSetLibraryActive;
  const [classifyOpenOverride, setClassifyOpenOverride] = useState<boolean | null>(null);
  const classifyOpen = classifyOpenOverride ?? (isClassifyActive ? true : true);

  const isClientLeadsActive = pathname === '/clients/leads' || pathname === '/clients';
  const isClientActiveUsersActive = pathname === '/clients/users';
  const isClientCategoryActive = isClientLeadsActive || isClientActiveUsersActive;
  const [clientOpenOverride, setClientOpenOverride] = useState<boolean | null>(null);
  const clientOpen = clientOpenOverride ?? (isClientCategoryActive ? true : true);

  const isDashboardActive = pathname === '/dashboard';

  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger if user is already typing in an input, textarea or contenteditable element
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === '/') {
        e.preventDefault();
        if (collapsed) {
          onToggle();
          setTimeout(() => {
            searchInputRef.current?.focus();
          }, 150);
        } else {
          searchInputRef.current?.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [collapsed, onToggle]);

  return (
    <aside
      className={`fixed top-0 left-0 bottom-0 z-30 flex flex-col transition-[width,padding] duration-300 ease-in-out select-none ${collapsed ? 'p-2' : 'p-3'
        } ${mobileOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full md:translate-x-0'}`}
      style={{
        width: collapsed ? '48px' : '240px',
        backgroundColor: 'var(--color-navbar-sidebar)',
        color: 'var(--color-text-nav)',
      }}
    >
      {/* Brand & Toggle Header */}
      <div className="h-10 relative flex items-center flex-none overflow-hidden select-none">
        {/* Logo + Name on the Left */}
        <div
          className={`flex items-center gap-2.5 overflow-hidden flex-1 min-w-0 transition-opacity duration-200 ${collapsed ? 'opacity-0 pointer-events-none' : 'opacity-100'
            }`}
        >
          <div
            className="w-8 h-8 rounded-[var(--radius-sm)] flex items-center justify-center flex-none shadow-sm overflow-hidden"
            style={{
              backgroundColor: 'var(--color-primary)',
              color: 'var(--color-button-text)',
            }}
          >
            <Logo size={18} fill="#ffffff" />
          </div>
          <span
            className="text-sm font-extrabold tracking-tight whitespace-nowrap"
            style={{
              color: 'var(--color-text-nav)',
            }}
          >
            <span className="block leading-tight">{APP_CONFIG.productName}</span><span className="block leading-tight" style={{ fontSize: 10.5, fontWeight: 500, letterSpacing: 0, color: 'var(--text-muted)' }}>A product of Feelz Films</span>
          </span>
        </div>

        {/* Toggle Button: When expanded, chevron on the right; when collapsed, list icon centered */}
        {!collapsed ? (
          <button
            type="button"
            onClick={mobileOpen && onMobileClose ? onMobileClose : onToggle}
            className="w-10 h-10 rounded-[var(--radius-md)] transition-colors cursor-pointer flex items-center justify-center hover:bg-[var(--bg-surface-hover)] flex-none"
            style={{
              color: 'var(--text-secondary)',
            }}
            title={mobileOpen ? 'Close Menu' : 'Collapse Sidebar'}
          >
            <SFIcon icon={sfChevronLeft} className="w-3.5 h-3.5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggle}
            className="w-8 h-8 rounded-[var(--radius-sm)] flex items-center justify-center transition-colors cursor-pointer hover:bg-[var(--bg-surface-hover)] mx-auto"
            style={{
              color: 'var(--text-secondary)',
            }}
            title="Expand Sidebar"
          >
            <SFIcon icon={sfLine3Horizontal} className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Navigation Items */}
      <nav className="flex-1 overflow-y-auto overflow-x-hidden pt-6 flex flex-col gap-1.5">

        {/* 1. Dashboard Link */}
        <Link
          href="/dashboard"
          prefetch={false}
          className="flex items-center w-full h-8 px-2.5 gap-2 rounded-[var(--small-BorderRadius)] text-xs transition-colors cursor-pointer overflow-hidden font-medium-12"
          style={{
            backgroundColor: isDashboardActive ? 'var(--nav-active-bg)' : 'transparent',
            color: isDashboardActive ? 'var(--nav-active-text)' : 'var(--text-secondary)',
          }}
          onMouseEnter={(e) => {
            if (!isDashboardActive) {
              e.currentTarget.style.backgroundColor = 'var(--bg-surface-hover)';
            }
          }}
          onMouseLeave={(e) => {
            if (!isDashboardActive) {
              e.currentTarget.style.backgroundColor = 'transparent';
            }
          }}
          title={collapsed ? 'Dashboard' : undefined}
        >
          <div className="w-4 h-4 flex-none flex items-center justify-center">
            <SFIcon icon={isDashboardActive ? sfChartBarXaxis : sfChartBar} className="w-3.5 h-3.5" />
          </div>
          <span
            className={`whitespace-nowrap font-medium-12 transition-opacity duration-200 ${collapsed ? 'opacity-0 pointer-events-none' : 'opacity-100'
              } ${isDashboardActive ? 'font-semibold-12' : ''}`}
          >
            Dashboard
          </span>
        </Link>

        {/* 2. Classify Category Title Header */}
        <div className="flex flex-col gap-1 mt-1.5">
          {!collapsed ? (
            <button
              type="button"
              onClick={() => setClassifyOpenOverride(!classifyOpen)}
              className="w-full flex items-center justify-between h-5 px-2.5 font-caps-medium-12 transition-colors cursor-pointer select-none text-left"
              style={{
                color: isClassifyActive ? 'var(--text-primary)' : 'var(--text-muted, #8c93a0)',
              }}
            >
              <span
                className={`transition-opacity duration-200 ${collapsed ? 'opacity-0' : 'opacity-100'
                  }`}
              >
                CLASSIFY
              </span>
              <SFIcon icon={sfChevronDown} className={`w-2.5 h-2.5 opacity-70 transition-transform duration-200 ${classifyOpen ? 'rotate-180' : ''
                  }`} />
            </button>
          ) : (
            <div className="h-5 w-full flex items-center justify-center">
              <div className="w-8 h-px bg-[var(--border-subtle)]" />
            </div>
          )}

          {/* Sub-items under Classify */}
          {(collapsed || classifyOpen) && (
            <div className="flex flex-col gap-1">
              {/* Sorting Library Link for YT Sorting */}
              <Link
                href="/yt-sorting/sets"
                prefetch={false}
                className="flex items-center w-full h-8 px-2.5 gap-2 rounded-[var(--small-BorderRadius)] text-xs transition-colors cursor-pointer overflow-hidden font-medium-12"
                style={{
                  fontWeight: isYtSortingSetLibraryActive ? 'var(--font-bold)' : 'var(--font-medium)',
                  backgroundColor: isYtSortingSetLibraryActive ? 'var(--nav-active-bg)' : 'transparent',
                  color: isYtSortingSetLibraryActive ? 'var(--nav-active-text)' : 'var(--text-secondary)',
                }}
                onMouseEnter={(e) => {
                  if (!isYtSortingSetLibraryActive) {
                    e.currentTarget.style.backgroundColor = 'var(--bg-surface-hover)';
                  }
                }}
                onMouseLeave={(e) => {
                  if (!isYtSortingSetLibraryActive) {
                    e.currentTarget.style.backgroundColor = 'transparent';
                  }
                }}
                title={collapsed ? 'Sorting Library' : undefined}
              >
                <div className="w-4 h-4 flex-none flex items-center justify-center">
                  <SFIcon icon={isYtSortingSetLibraryActive ? sfFolderFill : sfFolderBadgePlus} className="w-3.5 h-3.5" />
                </div>
                <span
                  className={`whitespace-nowrap font-medium-12 transition-opacity duration-200 ${collapsed ? 'opacity-0 pointer-events-none' : 'opacity-100'
                    } ${isYtSortingSetLibraryActive ? 'font-semibold-12' : ''}`}
                >
                  Sorting Library
                </span>
              </Link>
            </div>
          )}
        </div>

        {/* Radar Category: YouTube Radar -> Warm -> Warm Leads */}
        <div className="flex flex-col gap-1 mt-1.5">
          {!collapsed ? (
            <button
              type="button"
              onClick={() => setRadarOpenOverride(!radarOpen)}
              className="w-full flex items-center justify-between h-5 px-2.5 font-caps-medium-12 transition-colors cursor-pointer select-none text-left"
              style={{
                color: isRadarGroupActive ? 'var(--text-primary)' : 'var(--text-muted, #8c93a0)',
              }}
            >
              <span>RADAR</span>
              <SFIcon icon={sfChevronDown} className={`w-2.5 h-2.5 opacity-70 transition-transform duration-200 ${radarOpen ? 'rotate-180' : ''}`} />
            </button>
          ) : (
            <div className="h-5 w-full flex items-center justify-center">
              <div className="w-8 h-px bg-[var(--border-subtle)]" />
            </div>
          )}
          {(collapsed || radarOpen) && (
            <div className="flex flex-col gap-1">
              {[
                { href: '/radar', label: 'YouTube Radar', icon: sfDotRadiowavesLeftAndRight, on: isRadarActive },
                { href: '/radar/warm', label: 'Warm', icon: sfFlame, on: isWarmActive },
                { href: '/radar/contacts', label: 'Contacts', icon: sfPerson2, on: isContactsActive },
              ].map((it) => (
                <Link
                  key={it.href}
                  href={it.href}
                  prefetch={false}
                  className={`flex items-center w-full h-8 px-2.5 gap-2 rounded-[var(--small-BorderRadius)] text-xs transition-colors cursor-pointer overflow-hidden font-medium-12 ${it.on ? '' : 'hover:bg-[var(--bg-surface-hover)]'}`}
                  style={{
                    fontWeight: it.on ? 'var(--font-bold)' : 'var(--font-medium)',
                    backgroundColor: it.on ? 'var(--nav-active-bg)' : undefined,
                    color: it.on ? 'var(--nav-active-text)' : 'var(--text-secondary)',
                  }}
                  title={collapsed ? it.label : undefined}
                >
                  <div className="w-4 h-4 flex-none flex items-center justify-center">
                    <SFIcon icon={it.icon} className="w-3.5 h-3.5" />
                  </div>
                  <span
                    className={`whitespace-nowrap font-medium-12 transition-opacity duration-200 ${collapsed ? 'opacity-0 pointer-events-none' : 'opacity-100'} ${it.on ? 'font-semibold-12' : ''}`}
                  >
                    {it.label}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* 3. Outreach Category Title Header */}
        <div className="flex flex-col gap-1 mt-1.5">
          {!collapsed ? (
            <button
              type="button"
              onClick={() => setOutreachOpenOverride(!outreachOpen)}
              className="w-full flex items-center justify-between h-5 px-2.5 font-caps-medium-12 transition-colors cursor-pointer select-none text-left"
              style={{
                color: isOutreachActive ? 'var(--text-primary)' : 'var(--text-muted, #8c93a0)',
              }}
            >
              <span
                className={`transition-opacity duration-200 ${collapsed ? 'opacity-0' : 'opacity-100'
                  }`}
              >
                OUTREACH
              </span>
              <SFIcon icon={sfChevronDown} className={`w-2.5 h-2.5 opacity-70 transition-transform duration-200 ${outreachOpen ? 'rotate-180' : ''
                  }`} />
            </button>
          ) : (
            <div className="h-5 w-full flex items-center justify-center">
              <div className="w-8 h-px bg-[var(--border-subtle)]" />
            </div>
          )}

          {/* Sub-items under Outreach */}
          {(collapsed || outreachOpen) && (
            <div className="flex flex-col gap-1">
              {/* Outbox: people from Contacts with an email, getting their 5-email sequence */}
              <Link
                href="/radar/outbox"
                prefetch={false}
                className={`flex items-center w-full h-8 px-2.5 gap-2 rounded-[var(--small-BorderRadius)] text-xs transition-colors cursor-pointer overflow-hidden font-medium-12 ${isOutboxActive ? '' : 'hover:bg-[var(--bg-surface-hover)]'}`}
                style={{
                  fontWeight: isOutboxActive ? 'var(--font-bold)' : 'var(--font-medium)',
                  backgroundColor: isOutboxActive ? 'var(--nav-active-bg)' : undefined,
                  color: isOutboxActive ? 'var(--nav-active-text)' : 'var(--text-secondary)',
                }}
                title={collapsed ? 'Outbox' : undefined}
              >
                <div className="w-4 h-4 flex-none flex items-center justify-center">
                  <SFIcon icon={sfPaperplane} className="w-3.5 h-3.5" />
                </div>
                <span className={`whitespace-nowrap font-medium-12 transition-opacity duration-200 ${collapsed ? 'opacity-0 pointer-events-none' : 'opacity-100'} ${isOutboxActive ? 'font-semibold-12' : ''}`}>
                  Outbox
                </span>
              </Link>
              {/* Lead Sets Link for Outreach */}
              <Link
                href="/pipeline/sets"
                prefetch={false}
                className="flex items-center w-full h-8 px-2.5 gap-2 rounded-[var(--small-BorderRadius)] text-xs transition-colors cursor-pointer overflow-hidden font-medium-12"
                style={{
                  fontWeight: isPipelineSetLibraryActive ? 'var(--font-bold)' : 'var(--font-medium)',
                  backgroundColor: isPipelineSetLibraryActive ? 'var(--nav-active-bg)' : 'transparent',
                  color: isPipelineSetLibraryActive ? 'var(--nav-active-text)' : 'var(--text-secondary)',
                }}
                onMouseEnter={(e) => {
                  if (!isPipelineSetLibraryActive) {
                    e.currentTarget.style.backgroundColor = 'var(--bg-surface-hover)';
                  }
                }}
                onMouseLeave={(e) => {
                  if (!isPipelineSetLibraryActive) {
                    e.currentTarget.style.backgroundColor = 'transparent';
                  }
                }}
                title={collapsed ? 'Lead Sets' : undefined}
              >
                <div className="w-4 h-4 flex-none flex items-center justify-center">
                  <SFIcon icon={isPipelineSetLibraryActive ? sfFolderFill : sfFolderBadgePlus} className="w-3.5 h-3.5" />
                </div>
                <span
                  className={`whitespace-nowrap font-medium-12 transition-opacity duration-200 ${collapsed ? 'opacity-0 pointer-events-none' : 'opacity-100'
                    } ${isPipelineSetLibraryActive ? 'font-semibold-12' : ''}`}
                >
                  Lead Sets
                </span>
              </Link>

            </div>
          )}
        </div>

        {/* 4. Client Category Title Header (hidden for now; set SHOW_CLIENT_SECTION to true to bring it back) */}
        {SHOW_CLIENT_SECTION && (
        <div className="flex flex-col gap-1 mt-1.5">
          {!collapsed ? (
            <button
              type="button"
              onClick={() => setClientOpenOverride(!clientOpen)}
              className="w-full flex items-center justify-between h-5 px-2.5 font-caps-medium-12 transition-colors cursor-pointer select-none text-left"
              style={{
                color: isClientCategoryActive ? 'var(--text-primary)' : 'var(--text-muted, #8c93a0)',
              }}
            >
              <span
                className={`transition-opacity duration-200 ${collapsed ? 'opacity-0' : 'opacity-100'
                  }`}
              >
                CLIENT
              </span>
              <SFIcon icon={sfChevronDown} className={`w-2.5 h-2.5 opacity-70 transition-transform duration-200 ${clientOpen ? 'rotate-180' : ''
                  }`} />
            </button>
          ) : (
            <div className="h-5 w-full flex items-center justify-center">
              <div className="w-8 h-px bg-[var(--border-subtle)]" />
            </div>
          )}

          {/* Sub-items under Client */}
          {(collapsed || clientOpen) && (
            <div className="flex flex-col gap-1">
              {/* Leads */}
              <Link
                href="/clients/leads"
                prefetch={false}
                className="flex items-center w-full h-8 px-2.5 gap-2 rounded-[var(--small-BorderRadius)] text-xs transition-colors cursor-pointer overflow-hidden font-medium-12"
                style={{
                  fontWeight: isClientLeadsActive ? 'var(--font-bold)' : 'var(--font-medium)',
                  backgroundColor: isClientLeadsActive ? 'var(--nav-active-bg)' : 'transparent',
                  color: isClientLeadsActive ? 'var(--nav-active-text)' : 'var(--text-secondary)',
                }}
                onMouseEnter={(e) => {
                  if (!isClientLeadsActive) {
                    e.currentTarget.style.backgroundColor = 'var(--bg-surface-hover)';
                  }
                }}
                onMouseLeave={(e) => {
                  if (!isClientLeadsActive) {
                    e.currentTarget.style.backgroundColor = 'transparent';
                  }
                }}
                title={collapsed ? 'Leads' : undefined}
              >
                <div className="w-4 h-4 flex-none flex items-center justify-center">
                  <SFIcon icon={sfGrid} className="w-3.5 h-3.5" />
                </div>
                <span
                  className={`whitespace-nowrap font-medium-12 transition-opacity duration-200 ${collapsed ? 'opacity-0 pointer-events-none' : 'opacity-100'
                    } ${isClientLeadsActive ? 'font-semibold-12' : ''}`}
                >
                  Leads
                </span>
              </Link>

              {/* Active Users */}
              <Link
                href="/clients/users"
                prefetch={false}
                className="flex items-center w-full h-8 px-2.5 gap-2 rounded-[var(--small-BorderRadius)] text-xs transition-colors cursor-pointer overflow-hidden font-medium-12"
                style={{
                  fontWeight: isClientActiveUsersActive ? 'var(--font-bold)' : 'var(--font-medium)',
                  backgroundColor: isClientActiveUsersActive ? 'var(--nav-active-bg)' : 'transparent',
                  color: isClientActiveUsersActive ? 'var(--nav-active-text)' : 'var(--text-secondary)',
                }}
                onMouseEnter={(e) => {
                  if (!isClientActiveUsersActive) {
                    e.currentTarget.style.backgroundColor = 'var(--bg-surface-hover)';
                  }
                }}
                onMouseLeave={(e) => {
                  if (!isClientActiveUsersActive) {
                    e.currentTarget.style.backgroundColor = 'transparent';
                  }
                }}
                title={collapsed ? 'Active Users' : undefined}
              >
                <div className="w-4 h-4 flex-none flex items-center justify-center">
                  <SFIcon icon={isClientActiveUsersActive ? sfPersonBadgeCheckmarkFill : sfPersonBadgeCheckmark} className="w-3.5 h-3.5" />
                </div>
                <span
                  className={`whitespace-nowrap font-medium-12 transition-opacity duration-200 ${collapsed ? 'opacity-0 pointer-events-none' : 'opacity-100'
                    } ${isClientActiveUsersActive ? 'font-semibold-12' : ''}`}
                >
                  Active Users
                </span>
              </Link>
            </div>
          )}
        </div>
        )}
      </nav>
      <div className="pt-2 mt-2" style={{ borderTop: '1px solid var(--border-subtle)' }}>
        <OpporaCredits collapsed={collapsed} />
        <ThemeToggle collapsed={collapsed} />
      </div>
    </aside>
  );
}
