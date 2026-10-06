'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { APP_CONFIG } from '@/lib/constants';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faChartSimple,
  faTableColumns,
  faChevronLeft,
  faChevronDown,
  faBars,
  faUsers,
  faPaperPlane,
  faWandMagicSparkles,
  faFolderPlus,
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

  const isYtSortingSetLibraryActive = pathname === '/dashboard/yt-sorting/sets';
  const isPipelineSetLibraryActive = pathname === '/dashboard/pipeline/sets';

  const isPipelineActive = pathname === '/dashboard/pipeline' && !isPipelineSetLibraryActive;
  const isEditorsActive = pathname === '/dashboard/editors';
  const isOutreachActive = isPipelineActive || isEditorsActive || isPipelineSetLibraryActive;
  // Accordion open/close state for Outreach menu
  const [outreachOpenOverride, setOutreachOpenOverride] = useState<boolean | null>(null);
  const outreachOpen = outreachOpenOverride ?? (isOutreachActive ? true : true);

  const isYtSortingActive = pathname === '/dashboard/yt-sorting' && !isYtSortingSetLibraryActive;
  const isClassifyActive = isYtSortingActive || isYtSortingSetLibraryActive;
  const [classifyOpenOverride, setClassifyOpenOverride] = useState<boolean | null>(null);
  const classifyOpen = classifyOpenOverride ?? (isClassifyActive ? true : true);

  const isDashboardActive = pathname === '/dashboard';

  return (
    <aside
      className={`fixed top-0 left-0 bottom-0 z-50 flex flex-col border-r transition-all duration-200 ${
        mobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
      }`}
      style={{
        width: collapsed ? '60px' : '240px',
        backgroundColor: 'var(--color-navbar-sidebar)',
        borderColor: 'rgba(255, 255, 255, 0.1)',
        color: 'var(--color-text-nav)',
      }}
    >
      {/* Brand & Toggle Header */}
      <div
        className="flex items-center border-b"
        style={{
          height: '52px',
          borderColor: 'rgba(255, 255, 255, 0.1)',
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
                className="w-6 h-6 rounded-[var(--radius-sm)] flex items-center justify-center font-bold text-xs flex-none shadow-sm"
                style={{
                  backgroundColor: 'var(--color-primary)',
                  color: 'var(--color-button-text)',
                }}
              >
                {APP_CONFIG.productName.charAt(0)}
              </div>
              <span
                style={{
                  fontSize: 'var(--text-sm)',
                  fontWeight: 'var(--font-extrabold)',
                  color: 'var(--color-text-nav)',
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
              className="p-1.5 rounded-[var(--radius-sm)] transition-colors cursor-pointer flex items-center justify-center hover:bg-white/10"
              style={{
                color: 'var(--color-text-nav)',
                opacity: 0.85,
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
            className="w-9 h-9 rounded-[var(--radius-md)] flex items-center justify-center transition-all cursor-pointer hover:bg-white/10"
            style={{
              color: 'var(--color-text-nav)',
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
            backgroundColor: isDashboardActive ? 'var(--color-card-active)' : 'transparent',
            color: 'var(--color-text-nav)',
          }}
          onMouseEnter={(e) => {
            if (!isDashboardActive) {
              e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.08)';
            }
          }}
          onMouseLeave={(e) => {
            if (!isDashboardActive) {
              e.currentTarget.style.backgroundColor = 'transparent';
            }
          }}
          title={collapsed ? 'Dashboard' : undefined}
        >
          <FontAwesomeIcon icon={faChartSimple} className="w-3.5 h-3.5 flex-none" />
          {!collapsed && <span>Dashboard</span>}
        </Link>


        {/* 3. Classify Expandable Accordion Menu */}
        <div>
          <button
            type="button"
            onClick={() => {
              if (collapsed) {
                onToggle();
                setClassifyOpenOverride(true);
              } else {
                setClassifyOpenOverride(!classifyOpen);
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
              fontWeight: isClassifyActive ? 'var(--font-bold)' : 'var(--font-medium)',
              backgroundColor: isClassifyActive && !classifyOpen ? 'var(--color-card-active)' : 'transparent',
              color: 'var(--color-text-nav)',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.08)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = isClassifyActive && !classifyOpen ? 'var(--color-card-active)' : 'transparent';
            }}
            title={collapsed ? 'Classify' : undefined}
          >
            <div className="flex items-center gap-3">
              <FontAwesomeIcon icon={faWandMagicSparkles} className="w-3.5 h-3.5 flex-none" />
              {!collapsed && <span>Classify</span>}
            </div>
            {!collapsed && (
              <FontAwesomeIcon
                icon={faChevronDown}
                className={`w-2.5 h-2.5 opacity-70 transition-transform duration-200 ${
                  classifyOpen ? 'rotate-180' : ''
                }`}
              />
            )}
          </button>

          {/* Sub-items under Classify */}
          {(!collapsed && classifyOpen) && (
            <div className="pl-3 pt-1 flex flex-col gap-0.5 border-l ml-4 my-1" style={{ borderColor: 'rgba(255, 255, 255, 0.15)' }}>
              {/* YT Sorting Link */}
              <Link
                href="/dashboard/yt-sorting"
                prefetch={true}
                className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-[var(--radius-md)] text-[11.5px] transition-all cursor-pointer"
                style={{
                  fontWeight: isYtSortingActive ? 'var(--font-bold)' : 'var(--font-medium)',
                  backgroundColor: isYtSortingActive ? 'var(--color-card-active)' : 'transparent',
                  color: 'var(--color-text-nav)',
                }}
                onMouseEnter={(e) => {
                  if (!isYtSortingActive) {
                    e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.08)';
                  }
                }}
                onMouseLeave={(e) => {
                  if (!isYtSortingActive) {
                    e.currentTarget.style.backgroundColor = 'transparent';
                  }
                }}
              >
                <FontAwesomeIcon icon={faYoutube} className="w-3 h-3 flex-none" />
                <span>YT Sorting</span>
              </Link>

              {/* Set Library Link for YT Sorting */}
              <Link
                href="/dashboard/yt-sorting/sets"
                prefetch={true}
                className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-[var(--radius-md)] text-[11.5px] transition-all cursor-pointer"
                style={{
                  fontWeight: isYtSortingSetLibraryActive ? 'var(--font-bold)' : 'var(--font-medium)',
                  backgroundColor: isYtSortingSetLibraryActive ? 'var(--color-card-active)' : 'transparent',
                  color: 'var(--color-text-nav)',
                }}
                onMouseEnter={(e) => {
                  if (!isYtSortingSetLibraryActive) {
                    e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.08)';
                  }
                }}
                onMouseLeave={(e) => {
                  if (!isYtSortingSetLibraryActive) {
                    e.currentTarget.style.backgroundColor = 'transparent';
                  }
                }}
              >
                <FontAwesomeIcon icon={faFolderPlus} className="w-3 h-3 flex-none" style={{ color: 'var(--color-text-nav)' }} />
                <span>Set Library</span>
              </Link>
            </div>
          )}
        </div>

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
              backgroundColor: isOutreachActive && !outreachOpen ? 'var(--color-card-active)' : 'transparent',
              color: 'var(--color-text-nav)',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.08)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = isOutreachActive && !outreachOpen ? 'var(--color-card-active)' : 'transparent';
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
            <div className="pl-3 pt-1 flex flex-col gap-0.5 border-l ml-4 my-1" style={{ borderColor: 'rgba(255, 255, 255, 0.15)' }}>
              {/* Lead Pipeline (for both Admin & Editor) */}
              <Link
                href="/dashboard/pipeline"
                prefetch={true}
                className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-[var(--radius-md)] text-[11.5px] transition-all cursor-pointer"
                style={{
                  fontWeight: isPipelineActive ? 'var(--font-bold)' : 'var(--font-medium)',
                  backgroundColor: isPipelineActive ? 'var(--color-card-active)' : 'transparent',
                  color: 'var(--color-text-nav)',
                }}
                onMouseEnter={(e) => {
                  if (!isPipelineActive) {
                    e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.08)';
                  }
                }}
                onMouseLeave={(e) => {
                  if (!isPipelineActive) {
                    e.currentTarget.style.backgroundColor = 'transparent';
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
                    backgroundColor: isEditorsActive ? 'var(--color-card-active)' : 'transparent',
                    color: 'var(--color-text-nav)',
                  }}
                  onMouseEnter={(e) => {
                    if (!isEditorsActive) {
                      e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.08)';
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!isEditorsActive) {
                      e.currentTarget.style.backgroundColor = 'transparent';
                    }
                  }}
                >
                  <FontAwesomeIcon icon={faUsers} className="w-3 h-3 flex-none" />
                  <span>Editor Pipeline</span>
                </Link>
              )}

              {/* Set Library Link for Outreach Pipeline */}
              <Link
                href="/dashboard/pipeline/sets"
                prefetch={true}
                className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-[var(--radius-md)] text-[11.5px] transition-all cursor-pointer"
                style={{
                  fontWeight: isPipelineSetLibraryActive ? 'var(--font-bold)' : 'var(--font-medium)',
                  backgroundColor: isPipelineSetLibraryActive ? 'var(--color-card-active)' : 'transparent',
                  color: 'var(--color-text-nav)',
                }}
                onMouseEnter={(e) => {
                  if (!isPipelineSetLibraryActive) {
                    e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.08)';
                  }
                }}
                onMouseLeave={(e) => {
                  if (!isPipelineSetLibraryActive) {
                    e.currentTarget.style.backgroundColor = 'transparent';
                  }
                }}
              >
                <FontAwesomeIcon icon={faFolderPlus} className="w-3 h-3 flex-none" style={{ color: 'var(--color-text-nav)' }} />
                <span>Set Library</span>
              </Link>
            </div>
          )}
        </div>
      </nav>
    </aside>
  );
}
