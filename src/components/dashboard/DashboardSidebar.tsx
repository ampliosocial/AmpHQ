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

  const isYtSortingSetLibraryActive = pathname === '/yt-sorting/sets';
  const isPipelineSetLibraryActive = pathname === '/pipeline/sets';

  const isPipelineActive = pathname === '/pipeline' && !isPipelineSetLibraryActive;
  const isEditorsActive = pathname === '/editors';
  const isOutreachActive = isPipelineActive || isEditorsActive || isPipelineSetLibraryActive;
  // Accordion open/close state for Outreach menu
  const [outreachOpenOverride, setOutreachOpenOverride] = useState<boolean | null>(null);
  const outreachOpen = outreachOpenOverride ?? (isOutreachActive ? true : true);

  const isYtSortingActive = pathname === '/yt-sorting' && !isYtSortingSetLibraryActive;
  const isClassifyActive = isYtSortingActive || isYtSortingSetLibraryActive;
  const [classifyOpenOverride, setClassifyOpenOverride] = useState<boolean | null>(null);
  const classifyOpen = classifyOpenOverride ?? (isClassifyActive ? true : true);

  const isDashboardActive = pathname === '/dashboard';

  return (
    <aside
      className={`fixed top-0 left-0 bottom-0 z-30 flex flex-col transition-[width] duration-300 ease-in-out select-none p-3 ${
        mobileOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full md:translate-x-0'
      }`}
      style={{
        width: collapsed ? '64px' : '240px',
        backgroundColor: 'var(--color-navbar-sidebar)',
        color: 'var(--color-text-nav)',
      }}
    >
      {/* Brand & Toggle Header */}
      <div className="h-10 flex items-center justify-between flex-none overflow-hidden select-none">
        {!collapsed ? (
          <>
            {/* Logo + Name on the Left */}
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div
                className="w-8 h-8 rounded-[var(--radius-sm)] flex items-center justify-center font-bold text-xs flex-none shadow-sm"
                style={{
                  backgroundColor: 'var(--color-primary)',
                  color: 'var(--color-button-text)',
                }}
              >
                {APP_CONFIG.productName.charAt(0)}
              </div>
              <span
                className="text-sm font-extrabold tracking-tight whitespace-nowrap transition-opacity duration-200"
                style={{
                  color: 'var(--color-text-nav)',
                }}
              >
                {APP_CONFIG.productName}
              </span>
            </div>

            {/* Collapse Button on the Right */}
            <button
              type="button"
              onClick={mobileOpen && onMobileClose ? onMobileClose : onToggle}
              className="w-10 h-10 rounded-[var(--radius-md)] transition-colors cursor-pointer flex items-center justify-center hover:bg-[var(--bg-surface-hover)] flex-none"
              style={{
                color: 'var(--text-secondary)',
              }}
              title={mobileOpen ? 'Close Menu' : 'Collapse Sidebar'}
            >
              <FontAwesomeIcon icon={faChevronLeft} className="w-4 h-4" />
            </button>
          </>
        ) : (
          /* When Closed: Toggle Button centered with consistent 40x40 (w-10 h-10) size */
          <div className="w-10 h-10 flex items-center justify-center">
            <button
              type="button"
              onClick={onToggle}
              className="w-10 h-10 rounded-[var(--radius-md)] flex items-center justify-center transition-all cursor-pointer hover:bg-[var(--bg-surface-hover)]"
              style={{
                color: 'var(--text-secondary)',
              }}
              title="Expand Sidebar"
            >
              <FontAwesomeIcon icon={faBars} className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Navigation Items */}
      <nav
        className="flex-1 overflow-y-auto overflow-x-hidden pt-2 flex flex-col gap-1.5"
      >
        {/* 1. Dashboard Link */}
        <Link
          href="/dashboard"
          prefetch={true}
          className="flex items-center h-10 rounded-[var(--radius-md)] transition-all cursor-pointer overflow-hidden"
          style={{
            backgroundColor: isDashboardActive ? 'var(--color-primary)' : 'transparent',
            color: isDashboardActive ? 'var(--text-on-primary)' : 'var(--text-secondary)',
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
          <div className="w-10 h-10 flex-none flex items-center justify-center">
            <FontAwesomeIcon icon={faChartSimple} className="w-4 h-4" />
          </div>
          <span
            className={`whitespace-nowrap text-xs transition-opacity duration-200 ${isDashboardActive ? 'font-bold' : 'font-medium'
              } ${collapsed ? 'opacity-0' : 'opacity-100'}`}
          >
            Dashboard
          </span>
        </Link>

        {/* 2. Classify Expandable Accordion Menu */}
        <div className="overflow-hidden">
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
            className="w-full flex items-center h-10 rounded-[var(--radius-md)] transition-all cursor-pointer overflow-hidden"
            style={{
              backgroundColor: isClassifyActive ? 'var(--color-primary)' : 'transparent',
              color: isClassifyActive ? 'var(--text-on-primary)' : 'var(--text-secondary)',
            }}
            onMouseEnter={(e) => {
              if (!isClassifyActive) {
                e.currentTarget.style.backgroundColor = 'var(--bg-surface-hover)';
              }
            }}
            onMouseLeave={(e) => {
              if (!isClassifyActive) {
                e.currentTarget.style.backgroundColor = 'transparent';
              }
            }}
            title={collapsed ? 'Classify' : undefined}
          >
            <div className="w-10 h-10 flex-none flex items-center justify-center">
              <FontAwesomeIcon icon={faWandMagicSparkles} className="w-4 h-4" />
            </div>
            <div className={`flex-1 flex items-center justify-between pr-3 transition-opacity duration-200 ${collapsed ? 'opacity-0' : 'opacity-100'
              }`}>
              <span className={`text-xs ${isClassifyActive ? 'font-bold' : 'font-medium'}`}>
                Classify
              </span>
              <FontAwesomeIcon
                icon={faChevronDown}
                className={`w-2.5 h-2.5 opacity-70 transition-transform duration-200 ${classifyOpen ? 'rotate-180' : ''
                  }`}
              />
            </div>
          </button>

          {/* Sub-items under Classify */}
          {(!collapsed && classifyOpen) && (
            <div className="pl-3 pt-1 flex flex-col gap-1 border-l ml-5 my-1" style={{ borderColor: 'var(--border-subtle)' }}>
              {/* YT Sorting Link */}
              <Link
                href="/yt-sorting"
                prefetch={true}
                className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-[var(--radius-md)] text-[11.5px] transition-all cursor-pointer"
                style={{
                  fontWeight: isYtSortingActive ? 'var(--font-bold)' : 'var(--font-medium)',
                  backgroundColor: isYtSortingActive ? 'var(--color-primary-light)' : 'transparent',
                  color: isYtSortingActive ? 'var(--color-primary)' : 'var(--text-secondary)',
                }}
                onMouseEnter={(e) => {
                  if (!isYtSortingActive) {
                    e.currentTarget.style.backgroundColor = 'var(--bg-surface-hover)';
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
                href="/yt-sorting/sets"
                prefetch={true}
                className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-[var(--radius-md)] text-[11.5px] transition-all cursor-pointer"
                style={{
                  fontWeight: isYtSortingSetLibraryActive ? 'var(--font-bold)' : 'var(--font-medium)',
                  backgroundColor: isYtSortingSetLibraryActive ? 'var(--color-primary-light)' : 'transparent',
                  color: isYtSortingSetLibraryActive ? 'var(--color-primary)' : 'var(--text-secondary)',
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
              >
                <FontAwesomeIcon icon={faFolderPlus} className="w-3 h-3 flex-none" />
                <span>Set Library</span>
              </Link>
            </div>
          )}
        </div>

        {/* 3. Outreach Expandable Accordion */}
        <div className="overflow-hidden">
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
            className="w-full flex items-center h-10 rounded-[var(--radius-md)] transition-all cursor-pointer overflow-hidden"
            style={{
              backgroundColor: isOutreachActive ? 'var(--color-primary)' : 'transparent',
              color: isOutreachActive ? 'var(--text-on-primary)' : 'var(--text-secondary)',
            }}
            onMouseEnter={(e) => {
              if (!isOutreachActive) {
                e.currentTarget.style.backgroundColor = 'var(--bg-surface-hover)';
              }
            }}
            onMouseLeave={(e) => {
              if (!isOutreachActive) {
                e.currentTarget.style.backgroundColor = 'transparent';
              }
            }}
            title={collapsed ? 'Outreach' : undefined}
          >
            <div className="w-10 h-10 flex-none flex items-center justify-center">
              <FontAwesomeIcon icon={faPaperPlane} className="w-4 h-4" />
            </div>
            <div className={`flex-1 flex items-center justify-between pr-3 transition-opacity duration-200 ${collapsed ? 'opacity-0' : 'opacity-100'
              }`}>
              <span className={`text-xs ${isOutreachActive ? 'font-bold' : 'font-medium'}`}>
                Outreach
              </span>
              <FontAwesomeIcon
                icon={faChevronDown}
                className={`w-2.5 h-2.5 opacity-70 transition-transform duration-200 ${outreachOpen ? 'rotate-180' : ''
                  }`}
              />
            </div>
          </button>

          {/* Sub-items under Outreach */}
          {(!collapsed && outreachOpen) && (
            <div className="pl-3 pt-1 flex flex-col gap-1 border-l ml-5 my-1" style={{ borderColor: 'var(--border-subtle)' }}>
              {/* Lead Pipeline */}
              <Link
                href="/pipeline"
                prefetch={true}
                className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-[var(--radius-md)] text-[11.5px] transition-all cursor-pointer"
                style={{
                  fontWeight: isPipelineActive ? 'var(--font-bold)' : 'var(--font-medium)',
                  backgroundColor: isPipelineActive ? 'var(--color-primary-light)' : 'transparent',
                  color: isPipelineActive ? 'var(--color-primary)' : 'var(--text-secondary)',
                }}
                onMouseEnter={(e) => {
                  if (!isPipelineActive) {
                    e.currentTarget.style.backgroundColor = 'var(--bg-surface-hover)';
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

              {/* Editor Pipeline */}
              {canManageUsers && (
                <Link
                  href="/editors"
                  prefetch={true}
                  className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-[var(--radius-md)] text-[11.5px] transition-all cursor-pointer"
                  style={{
                    fontWeight: isEditorsActive ? 'var(--font-bold)' : 'var(--font-medium)',
                    backgroundColor: isEditorsActive ? 'var(--color-primary-light)' : 'transparent',
                    color: isEditorsActive ? 'var(--color-primary)' : 'var(--text-secondary)',
                  }}
                  onMouseEnter={(e) => {
                    if (!isEditorsActive) {
                      e.currentTarget.style.backgroundColor = 'var(--bg-surface-hover)';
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

              {/* Set Library Link for Outreach */}
              <Link
                href="/pipeline/sets"
                prefetch={true}
                className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-[var(--radius-md)] text-[11.5px] transition-all cursor-pointer"
                style={{
                  fontWeight: isPipelineSetLibraryActive ? 'var(--font-bold)' : 'var(--font-medium)',
                  backgroundColor: isPipelineSetLibraryActive ? 'var(--color-primary-light)' : 'transparent',
                  color: isPipelineSetLibraryActive ? 'var(--color-primary)' : 'var(--text-secondary)',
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
              >
                <FontAwesomeIcon icon={faFolderPlus} className="w-3 h-3 flex-none" />
                <span>Set Library</span>
              </Link>
            </div>
          )}
        </div>
      </nav>
    </aside>
  );
}
