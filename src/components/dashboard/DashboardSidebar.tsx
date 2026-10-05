'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { APP_CONFIG, EXTERNAL_LINKS } from '@/lib/constants';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faChartSimple,
  faTableColumns,
  faChevronLeft,
  faChevronDown,
  faBars,
  faUserGear,
  faUsers,
  faPaperPlane,
  faRobot,
  faArrowUpRightFromSquare,
} from '@fortawesome/free-solid-svg-icons';
import { faYoutube } from '@fortawesome/free-brands-svg-icons';

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
  mobileOpen?: boolean;
  onMobileClose?: () => void;
  canManageUsers?: boolean;
}

export default function DashboardSidebar({
  collapsed,
  onToggle,
  mobileOpen = false,
  onMobileClose,
  canManageUsers = false,
}: SidebarProps) {
  const pathname = usePathname();

  const isPipelineActive = pathname === '/dashboard/pipeline';
  const isEditorsActive = pathname === '/dashboard/editors';
  const isOutreachActive = isPipelineActive || isEditorsActive;
  // Accordion open/close state for Outreach menu
  const [outreachOpenOverride, setOutreachOpenOverride] = useState<boolean | null>(null);
  const outreachOpen = outreachOpenOverride ?? (isOutreachActive ? true : true);

  const isUsersActive = pathname === '/dashboard/users';
  const isDashboardActive = pathname === '/dashboard';

  return (
    <aside
      className={`fixed top-0 left-0 bottom-0 z-50 flex flex-col border-r transition-all duration-200 ${
        mobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
      }`}
      style={{
        width: collapsed ? '60px' : '240px',
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      {/* Brand & Toggle Header */}
      <div
        className="flex items-center border-b"
        style={{
          height: '52px',
          borderColor: 'var(--border-subtle)',
          paddingLeft: collapsed ? '0' : 'var(--space-4)',
          paddingRight: collapsed ? '0' : 'var(--space-3)',
          justifyContent: collapsed ? 'center' : 'space-between',
        }}
      >
        {!collapsed ? (
          <>
            {/* Logo + Name on the Left */}
            <div className="flex items-center gap-2 overflow-hidden">
              <div
                className="w-6 h-6 rounded-[var(--radius-sm)] flex items-center justify-center font-bold text-xs flex-none"
                style={{
                  backgroundColor: 'var(--color-primary)',
                  color: '#ffffff',
                }}
              >
                {APP_CONFIG.productName.charAt(0)}
              </div>
              <span
                style={{
                  fontSize: 'var(--text-sm)',
                  fontWeight: 'var(--font-extrabold)',
                  color: 'var(--text-primary)',
                  letterSpacing: '-0.01em',
                }}
              >
                {APP_CONFIG.productName}
              </span>
            </div>

            {/* Collapse / Close Button on the Right */}
            <button
              type="button"
              onClick={mobileOpen && onMobileClose ? onMobileClose : onToggle}
              className="p-1.5 rounded-[var(--radius-sm)] transition-colors cursor-pointer flex items-center justify-center hover:bg-[var(--bg-surface-hover)]"
              style={{
                color: 'var(--text-secondary)',
              }}
              title={mobileOpen ? 'Close Menu' : 'Collapse Sidebar'}
            >
              <FontAwesomeIcon icon={faChevronLeft} className="w-3.5 h-3.5" />
            </button>
          </>
        ) : (
          /* When Closed: Only the sidebar toggle button, no logo */
          <button
            type="button"
            onClick={onToggle}
            className="w-9 h-9 rounded-[var(--radius-md)] flex items-center justify-center transition-all cursor-pointer hover:bg-[var(--bg-surface-hover)]"
            style={{
              color: 'var(--text-secondary)',
            }}
            title="Expand Sidebar"
          >
            <FontAwesomeIcon icon={faBars} className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Navigation Items */}
      <nav
        className="flex-1 overflow-y-auto"
        style={{
          padding: 'var(--space-2)',
          display: 'flex',
          flexDirection: 'column',
          gap: 'var(--space-1)',
        }}
      >
        {/* 1. Dashboard Link */}
        <Link
          href="/dashboard"
          prefetch={true}
          className="flex items-center transition-all cursor-pointer"
          style={{
            paddingLeft: collapsed ? '0' : 'var(--space-3)',
            paddingRight: collapsed ? '0' : 'var(--space-3)',
            paddingTop: 'var(--space-2)',
            paddingBottom: 'var(--space-2)',
            justifyContent: collapsed ? 'center' : 'flex-start',
            gap: 'var(--space-3)',
            borderRadius: 'var(--radius-md)',
            fontSize: 'var(--text-xs)',
            fontWeight: isDashboardActive ? 'var(--font-bold)' : 'var(--font-medium)',
            backgroundColor: isDashboardActive ? 'var(--color-primary-subtle)' : 'transparent',
            color: isDashboardActive ? 'var(--color-primary)' : 'var(--text-secondary)',
          }}
          onMouseEnter={(e) => {
            if (!isDashboardActive) {
              e.currentTarget.style.backgroundColor = 'var(--bg-surface-hover)';
              e.currentTarget.style.color = 'var(--text-primary)';
            }
          }}
          onMouseLeave={(e) => {
            if (!isDashboardActive) {
              e.currentTarget.style.backgroundColor = 'transparent';
              e.currentTarget.style.color = 'var(--text-secondary)';
            }
          }}
          title={collapsed ? 'Dashboard' : undefined}
        >
          <FontAwesomeIcon icon={faChartSimple} className="w-3.5 h-3.5 flex-none" />
          {!collapsed && <span>Dashboard</span>}
        </Link>

        {/* 2. Scraper Link */}
        <a
          href={EXTERNAL_LINKS.scraperBot}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between transition-all cursor-pointer group"
          style={{
            paddingLeft: collapsed ? '0' : 'var(--space-3)',
            paddingRight: collapsed ? '0' : 'var(--space-3)',
            paddingTop: 'var(--space-2)',
            paddingBottom: 'var(--space-2)',
            justifyContent: collapsed ? 'center' : 'space-between',
            borderRadius: 'var(--radius-md)',
            fontSize: 'var(--text-xs)',
            fontWeight: 'var(--font-medium)',
            backgroundColor: 'transparent',
            color: 'var(--text-secondary)',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = 'var(--bg-surface-hover)';
            e.currentTarget.style.color = 'var(--text-primary)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = 'transparent';
            e.currentTarget.style.color = 'var(--text-secondary)';
          }}
          title={collapsed ? 'Scraper (External Tool)' : undefined}
        >
          <div className="flex items-center gap-3">
            <FontAwesomeIcon icon={faRobot} className="w-3.5 h-3.5 flex-none" />
            {!collapsed && <span>Scraper</span>}
          </div>
          {!collapsed && (
            <FontAwesomeIcon
              icon={faArrowUpRightFromSquare}
              className="w-2.5 h-2.5 opacity-50 group-hover:opacity-100 transition-opacity"
            />
          )}
        </a>

        {/* 3. YT Sorting Button */}
        <Link
          href="/dashboard/yt-sorting"
          prefetch={true}
          className="flex items-center transition-all cursor-pointer"
          style={{
            paddingLeft: collapsed ? '0' : 'var(--space-3)',
            paddingRight: collapsed ? '0' : 'var(--space-3)',
            paddingTop: 'var(--space-2)',
            paddingBottom: 'var(--space-2)',
            justifyContent: collapsed ? 'center' : 'flex-start',
            gap: 'var(--space-3)',
            borderRadius: 'var(--radius-md)',
            fontSize: 'var(--text-xs)',
            fontWeight: pathname === '/dashboard/yt-sorting' ? 'var(--font-bold)' : 'var(--font-medium)',
            backgroundColor: pathname === '/dashboard/yt-sorting' ? 'var(--color-primary-subtle)' : 'transparent',
            color: pathname === '/dashboard/yt-sorting' ? 'var(--color-primary)' : 'var(--text-secondary)',
          }}
          onMouseEnter={(e) => {
            if (pathname !== '/dashboard/yt-sorting') {
              e.currentTarget.style.backgroundColor = 'var(--bg-surface-hover)';
              e.currentTarget.style.color = 'var(--text-primary)';
            }
          }}
          onMouseLeave={(e) => {
            if (pathname !== '/dashboard/yt-sorting') {
              e.currentTarget.style.backgroundColor = 'transparent';
              e.currentTarget.style.color = 'var(--text-secondary)';
            }
          }}
          title={collapsed ? 'YT Sorting' : undefined}
        >
          <FontAwesomeIcon icon={faYoutube} className="w-3.5 h-3.5 flex-none" />
          {!collapsed && <span>YT Sorting</span>}
        </Link>

        {/* 4. Outreach Expandable Accordion (for both Admin and Editor) */}
        <div>
          <button
            type="button"
            onClick={() => {
              if (collapsed) {
                onToggle();
                setOutreachOpenOverride(true);
              } else {
                setOutreachOpenOverride(!outreachOpen);
              }
            }}
            className="w-full flex items-center transition-all cursor-pointer"
            style={{
              paddingLeft: collapsed ? '0' : 'var(--space-3)',
              paddingRight: collapsed ? '0' : 'var(--space-3)',
              paddingTop: 'var(--space-2)',
              paddingBottom: 'var(--space-2)',
              justifyContent: collapsed ? 'center' : 'space-between',
              borderRadius: 'var(--radius-md)',
              fontSize: 'var(--text-xs)',
              fontWeight: isOutreachActive ? 'var(--font-bold)' : 'var(--font-medium)',
              backgroundColor: isOutreachActive && !outreachOpen ? 'var(--color-primary-subtle)' : 'transparent',
              color: isOutreachActive ? 'var(--color-primary)' : 'var(--text-secondary)',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = 'var(--bg-surface-hover)';
              e.currentTarget.style.color = 'var(--text-primary)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = isOutreachActive && !outreachOpen ? 'var(--color-primary-subtle)' : 'transparent';
              e.currentTarget.style.color = isOutreachActive ? 'var(--color-primary)' : 'var(--text-secondary)';
            }}
            title={collapsed ? 'Outreach' : undefined}
          >
            <div className="flex items-center gap-3">
              <FontAwesomeIcon icon={faPaperPlane} className="w-3.5 h-3.5 flex-none" />
              {!collapsed && <span>Outreach</span>}
            </div>
            {!collapsed && (
              <FontAwesomeIcon
                icon={faChevronDown}
                className={`w-2.5 h-2.5 opacity-70 transition-transform duration-200 ${
                  outreachOpen ? 'rotate-180' : ''
                }`}
              />
            )}
          </button>

          {/* Sub-items under Outreach */}
          {(!collapsed && outreachOpen) && (
            <div className="pl-4 pt-1 flex flex-col gap-0.5 border-l ml-4 my-1" style={{ borderColor: 'var(--border-subtle)' }}>
              {/* Lead Pipeline (for both Admin & Editor) */}
              <Link
                href="/dashboard/pipeline"
                prefetch={true}
                className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-[var(--radius-md)] text-[11.5px] transition-all cursor-pointer"
                style={{
                  fontWeight: isPipelineActive ? 'var(--font-bold)' : 'var(--font-medium)',
                  backgroundColor: isPipelineActive ? 'var(--color-primary-subtle)' : 'transparent',
                  color: isPipelineActive ? 'var(--color-primary)' : 'var(--text-secondary)',
                }}
                onMouseEnter={(e) => {
                  if (!isPipelineActive) {
                    e.currentTarget.style.backgroundColor = 'var(--bg-surface-hover)';
                    e.currentTarget.style.color = 'var(--text-primary)';
                  }
                }}
                onMouseLeave={(e) => {
                  if (!isPipelineActive) {
                    e.currentTarget.style.backgroundColor = 'transparent';
                    e.currentTarget.style.color = 'var(--text-secondary)';
                  }
                }}
              >
                <FontAwesomeIcon icon={faTableColumns} className="w-3 h-3 flex-none" />
                <span>Lead Pipeline</span>
              </Link>

              {/* Editor Pipeline (Admin/Owner view) */}
              {canManageUsers && (
                <Link
                  href="/dashboard/editors"
                  prefetch={true}
                  className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-[var(--radius-md)] text-[11.5px] transition-all cursor-pointer"
                  style={{
                    fontWeight: isEditorsActive ? 'var(--font-bold)' : 'var(--font-medium)',
                    backgroundColor: isEditorsActive ? 'var(--color-primary-subtle)' : 'transparent',
                    color: isEditorsActive ? 'var(--color-primary)' : 'var(--text-secondary)',
                  }}
                  onMouseEnter={(e) => {
                    if (!isEditorsActive) {
                      e.currentTarget.style.backgroundColor = 'var(--bg-surface-hover)';
                      e.currentTarget.style.color = 'var(--text-primary)';
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!isEditorsActive) {
                      e.currentTarget.style.backgroundColor = 'transparent';
                      e.currentTarget.style.color = 'var(--text-secondary)';
                    }
                  }}
                >
                  <FontAwesomeIcon icon={faUsers} className="w-3 h-3 flex-none" />
                  <span>Editor Pipeline</span>
                </Link>
              )}
            </div>
          )}
        </div>
      </nav>

      {/* Bottom Side Button: Team & Access Settings (Super Admin / Agency Owner only) */}
      {canManageUsers && (
        <div
          className="border-t"
          style={{
            padding: 'var(--space-2)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <Link
            href="/dashboard/users"
            prefetch={true}
            className="flex items-center transition-all cursor-pointer"
            style={{
              paddingLeft: collapsed ? '0' : 'var(--space-3)',
              paddingRight: collapsed ? '0' : 'var(--space-3)',
              paddingTop: 'var(--space-2)',
              paddingBottom: 'var(--space-2)',
              justifyContent: collapsed ? 'center' : 'flex-start',
              gap: 'var(--space-3)',
              borderRadius: 'var(--radius-md)',
              fontSize: 'var(--text-xs)',
              fontWeight: isUsersActive ? 'var(--font-bold)' : 'var(--font-medium)',
              backgroundColor: isUsersActive ? 'var(--color-primary-subtle)' : 'transparent',
              color: isUsersActive ? 'var(--color-primary)' : 'var(--text-secondary)',
            }}
            onMouseEnter={(e) => {
              if (!isUsersActive) {
                e.currentTarget.style.backgroundColor = 'var(--bg-surface-hover)';
                e.currentTarget.style.color = 'var(--text-primary)';
              }
            }}
            onMouseLeave={(e) => {
              if (!isUsersActive) {
                e.currentTarget.style.backgroundColor = 'transparent';
                e.currentTarget.style.color = 'var(--text-secondary)';
              }
            }}
            title={collapsed ? 'User Settings' : undefined}
          >
            <FontAwesomeIcon icon={faUserGear} className="w-3.5 h-3.5 flex-none" />
            {!collapsed && <span>User Settings</span>}
          </Link>
        </div>
      )}
    </aside>
  );
}
