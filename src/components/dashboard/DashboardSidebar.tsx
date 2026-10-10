'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { APP_CONFIG } from '@/lib/constants';
import {
  BsSearch,
  BsBarChart,
  BsBarChartFill,
  BsFilterCircle,
  BsFilterCircleFill,
  BsFolderPlus,
  BsFolderFill,
  BsTable,
  BsPeople,
  BsPeopleFill,
  BsPersonCheck,
  BsPersonFillCheck,
  BsChevronDown,
  BsChevronLeft,
  BsList,
} from 'react-icons/bs';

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
      className={`fixed top-0 left-0 bottom-0 z-30 flex flex-col transition-[width] duration-300 ease-in-out select-none p-3 ${mobileOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full md:translate-x-0'
        }`}
      style={{
        width: collapsed ? '64px' : '240px',
        backgroundColor: 'var(--color-navbar-sidebar)',
        color: 'var(--color-text-nav)',
      }}
    >
      {/* Brand & Toggle Header */}
      <div className="h-10 relative flex items-center flex-none overflow-hidden select-none">
        {/* Logo + Name on the Left */}
        <div
          className={`flex items-center gap-2.5 overflow-hidden flex-1 min-w-0 transition-opacity duration-200 ${
            collapsed ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        >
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
            className="text-sm font-extrabold tracking-tight whitespace-nowrap"
            style={{
              color: 'var(--color-text-nav)',
            }}
          >
            {APP_CONFIG.productName}
          </span>
        </div>

        {/* Toggle Button: When expanded, chevron on the right; when collapsed, list icon on the left */}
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
            <BsChevronLeft className="w-3.5 h-3.5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggle}
            className="absolute left-0 top-0 w-10 h-10 rounded-[var(--radius-md)] flex items-center justify-center transition-colors cursor-pointer hover:bg-[var(--bg-surface-hover)]"
            style={{
              color: 'var(--text-secondary)',
            }}
            title="Expand Sidebar"
          >
            <BsList className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Navigation Items */}
      <nav className="flex-1 overflow-y-auto overflow-x-hidden pt-2 flex flex-col gap-1.5">
        {/* Search Bar */}
        <div className="mb-1">
          {!collapsed ? (
            <div
              className="group relative flex items-center w-full h-10 px-3 rounded-[var(--radius-md)] bg-[var(--bg-surface-hover)]/60 hover:bg-[var(--bg-surface-hover)] focus-within:bg-[var(--bg-surface-hover)] focus-within:ring-1 focus-within:ring-[var(--border-subtle)] focus-within:brightness-90 transition-colors duration-150 cursor-text"
              onClick={() => searchInputRef.current?.focus()}
            >
              <div className="w-4 h-4 flex-none flex items-center justify-center mr-2.5">
                <BsSearch className="w-3.5 h-3.5 text-[var(--text-secondary)] opacity-70 group-focus-within:opacity-100 group-focus-within:text-[var(--text-primary)] transition-all" />
              </div>
              <input
                ref={searchInputRef}
                type="text"
                placeholder="Search"
                className="w-full bg-transparent text-xs text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70 outline-none border-none p-0 focus:ring-0"
              />
              <kbd className="hidden sm:inline-flex group-focus-within:hidden items-center justify-center px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-secondary)] bg-[var(--bg-surface)] rounded border border-[var(--border-subtle)] shadow-xs opacity-80 select-none pointer-events-none transition-all">
                /
              </kbd>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                onToggle();
                setTimeout(() => {
                  searchInputRef.current?.focus();
                }, 150);
              }}
              className="flex items-center w-full h-10 px-3 rounded-[var(--radius-md)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] transition-colors cursor-pointer"
              title="Search (/)"
            >
              <div className="w-4 h-4 flex-none flex items-center justify-center">
                <BsSearch className="w-3.5 h-3.5" />
              </div>
            </button>
          )}
        </div>

        {/* 1. Dashboard Link */}
        <Link
          href="/dashboard"
          prefetch={true}
          className="flex items-center w-full h-8 px-2.5 gap-2 rounded-[var(--small-BorderRadius)] text-xs transition-colors cursor-pointer overflow-hidden font-medium-12"
          style={{
            backgroundColor: isDashboardActive ? 'var(--color-primary)' : 'transparent',
            color: isDashboardActive ? '#ffffff' : 'var(--text-secondary)',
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
            {isDashboardActive ? (
              <BsBarChartFill className="w-3.5 h-3.5" />
            ) : (
              <BsBarChart className="w-3.5 h-3.5" />
            )}
          </div>
          <span
            className={`whitespace-nowrap font-medium-12 transition-opacity duration-200 ${
              collapsed ? 'opacity-0 pointer-events-none' : 'opacity-100'
            } ${isDashboardActive ? 'font-bold-12 text-white' : ''}`}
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
                className={`transition-opacity duration-200 ${
                  collapsed ? 'opacity-0' : 'opacity-100'
                }`}
              >
                CLASSIFY
              </span>
              <BsChevronDown
                className={`w-2.5 h-2.5 opacity-70 transition-transform duration-200 ${
                  classifyOpen ? 'rotate-180' : ''
                }`}
              />
            </button>
          ) : (
            <div className="h-5 w-full flex items-center justify-center">
              <div className="w-8 h-px bg-[var(--border-subtle)]" />
            </div>
          )}

          {/* Sub-items under Classify */}
          {(collapsed || classifyOpen) && (
            <div className="flex flex-col gap-1">
              {/* YT Sorting Link */}
              <Link
                href="/yt-sorting"
                prefetch={true}
                className="flex items-center w-full h-8 px-2.5 gap-2 rounded-[var(--small-BorderRadius)] text-xs transition-colors cursor-pointer overflow-hidden font-medium-12"
                style={{
                  fontWeight: isYtSortingActive ? 'var(--font-bold)' : 'var(--font-medium)',
                  backgroundColor: isYtSortingActive ? 'var(--color-primary)' : 'transparent',
                  color: isYtSortingActive ? '#ffffff' : 'var(--text-secondary)',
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
                title={collapsed ? 'YT Sorting' : undefined}
              >
                <div className="w-4 h-4 flex-none flex items-center justify-center">
                  {isYtSortingActive ? (
                    <BsFilterCircleFill className="w-3.5 h-3.5" />
                  ) : (
                    <BsFilterCircle className="w-3.5 h-3.5" />
                  )}
                </div>
                <span
                  className={`whitespace-nowrap font-medium-12 transition-opacity duration-200 ${
                    collapsed ? 'opacity-0 pointer-events-none' : 'opacity-100'
                  } ${isYtSortingActive ? 'font-bold-12 text-white' : ''}`}
                >
                  YT Sorting
                </span>
              </Link>

              {/* Set Library Link for YT Sorting */}
              <Link
                href="/yt-sorting/sets"
                prefetch={true}
                className="flex items-center w-full h-8 px-2.5 gap-2 rounded-[var(--small-BorderRadius)] text-xs transition-colors cursor-pointer overflow-hidden font-medium-12"
                style={{
                  fontWeight: isYtSortingSetLibraryActive ? 'var(--font-bold)' : 'var(--font-medium)',
                  backgroundColor: isYtSortingSetLibraryActive ? 'var(--color-primary)' : 'transparent',
                  color: isYtSortingSetLibraryActive ? '#ffffff' : 'var(--text-secondary)',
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
                title={collapsed ? 'Set Library' : undefined}
              >
                <div className="w-4 h-4 flex-none flex items-center justify-center">
                  {isYtSortingSetLibraryActive ? (
                    <BsFolderFill className="w-3.5 h-3.5" />
                  ) : (
                    <BsFolderPlus className="w-3.5 h-3.5" />
                  )}
                </div>
                <span
                  className={`whitespace-nowrap font-medium-12 transition-opacity duration-200 ${
                    collapsed ? 'opacity-0 pointer-events-none' : 'opacity-100'
                  } ${isYtSortingSetLibraryActive ? 'font-bold-12 text-white' : ''}`}
                >
                  Set Library
                </span>
              </Link>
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
                className={`transition-opacity duration-200 ${
                  collapsed ? 'opacity-0' : 'opacity-100'
                }`}
              >
                OUTREACH
              </span>
              <BsChevronDown
                className={`w-2.5 h-2.5 opacity-70 transition-transform duration-200 ${
                  outreachOpen ? 'rotate-180' : ''
                }`}
              />
            </button>
          ) : (
            <div className="h-5 w-full flex items-center justify-center">
              <div className="w-8 h-px bg-[var(--border-subtle)]" />
            </div>
          )}

          {/* Sub-items under Outreach */}
          {(collapsed || outreachOpen) && (
            <div className="flex flex-col gap-1">
              {/* Lead Pipeline */}
              <Link
                href="/pipeline"
                prefetch={true}
                className="flex items-center w-full h-8 px-2.5 gap-2 rounded-[var(--small-BorderRadius)] text-xs transition-colors cursor-pointer overflow-hidden font-medium-12"
                style={{
                  fontWeight: isPipelineActive ? 'var(--font-bold)' : 'var(--font-medium)',
                  backgroundColor: isPipelineActive ? 'var(--color-primary)' : 'transparent',
                  color: isPipelineActive ? '#ffffff' : 'var(--text-secondary)',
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
                title={collapsed ? 'Lead Pipeline' : undefined}
              >
                <div className="w-4 h-4 flex-none flex items-center justify-center">
                  <BsTable className="w-3.5 h-3.5" />
                </div>
                <span
                  className={`whitespace-nowrap font-medium-12 transition-opacity duration-200 ${
                    collapsed ? 'opacity-0 pointer-events-none' : 'opacity-100'
                  } ${isPipelineActive ? 'font-bold-12 text-white' : ''}`}
                >
                  Lead Pipeline
                </span>
              </Link>

              {/* Editor Pipeline */}
              {canManageUsers && (
                <Link
                  href="/editors"
                  prefetch={true}
                  className="flex items-center w-full h-8 px-2.5 gap-2 rounded-[var(--small-BorderRadius)] text-xs transition-colors cursor-pointer overflow-hidden font-medium-12"
                  style={{
                    fontWeight: isEditorsActive ? 'var(--font-bold)' : 'var(--font-medium)',
                    backgroundColor: isEditorsActive ? 'var(--color-primary)' : 'transparent',
                    color: isEditorsActive ? '#ffffff' : 'var(--text-secondary)',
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
                  title={collapsed ? 'Editor Pipeline' : undefined}
                >
                  <div className="w-4 h-4 flex-none flex items-center justify-center">
                    {isEditorsActive ? (
                      <BsPeopleFill className="w-3.5 h-3.5" />
                    ) : (
                      <BsPeople className="w-3.5 h-3.5" />
                    )}
                  </div>
                  <span
                    className={`whitespace-nowrap font-medium-12 transition-opacity duration-200 ${
                      collapsed ? 'opacity-0 pointer-events-none' : 'opacity-100'
                    } ${isEditorsActive ? 'font-bold-12 text-white' : ''}`}
                  >
                    Editor Pipeline
                  </span>
                </Link>
              )}

              {/* Set Library Link for Outreach */}
              <Link
                href="/pipeline/sets"
                prefetch={true}
                className="flex items-center w-full h-8 px-2.5 gap-2 rounded-[var(--small-BorderRadius)] text-xs transition-colors cursor-pointer overflow-hidden font-medium-12"
                style={{
                  fontWeight: isPipelineSetLibraryActive ? 'var(--font-bold)' : 'var(--font-medium)',
                  backgroundColor: isPipelineSetLibraryActive ? 'var(--color-primary)' : 'transparent',
                  color: isPipelineSetLibraryActive ? '#ffffff' : 'var(--text-secondary)',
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
                title={collapsed ? 'Set Library' : undefined}
              >
                <div className="w-4 h-4 flex-none flex items-center justify-center">
                  {isPipelineSetLibraryActive ? (
                    <BsFolderFill className="w-3.5 h-3.5" />
                  ) : (
                    <BsFolderPlus className="w-3.5 h-3.5" />
                  )}
                </div>
                <span
                  className={`whitespace-nowrap font-medium-12 transition-opacity duration-200 ${
                    collapsed ? 'opacity-0 pointer-events-none' : 'opacity-100'
                  } ${isPipelineSetLibraryActive ? 'font-bold-12 text-white' : ''}`}
                >
                  Set Library
                </span>
              </Link>
            </div>
          )}
        </div>

        {/* 4. Client Category Title Header */}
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
                className={`transition-opacity duration-200 ${
                  collapsed ? 'opacity-0' : 'opacity-100'
                }`}
              >
                CLIENT
              </span>
              <BsChevronDown
                className={`w-2.5 h-2.5 opacity-70 transition-transform duration-200 ${
                  clientOpen ? 'rotate-180' : ''
                }`}
              />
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
                prefetch={true}
                className="flex items-center w-full h-8 px-2.5 gap-2 rounded-[var(--small-BorderRadius)] text-xs transition-colors cursor-pointer overflow-hidden font-medium-12"
                style={{
                  fontWeight: isClientLeadsActive ? 'var(--font-bold)' : 'var(--font-medium)',
                  backgroundColor: isClientLeadsActive ? 'var(--color-primary)' : 'transparent',
                  color: isClientLeadsActive ? '#ffffff' : 'var(--text-secondary)',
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
                  <BsTable className="w-3.5 h-3.5" />
                </div>
                <span
                  className={`whitespace-nowrap font-medium-12 transition-opacity duration-200 ${
                    collapsed ? 'opacity-0 pointer-events-none' : 'opacity-100'
                  } ${isClientLeadsActive ? 'font-bold-12 text-white' : ''}`}
                >
                  Leads
                </span>
              </Link>

              {/* Active Users */}
              <Link
                href="/clients/users"
                prefetch={true}
                className="flex items-center w-full h-8 px-2.5 gap-2 rounded-[var(--small-BorderRadius)] text-xs transition-colors cursor-pointer overflow-hidden font-medium-12"
                style={{
                  fontWeight: isClientActiveUsersActive ? 'var(--font-bold)' : 'var(--font-medium)',
                  backgroundColor: isClientActiveUsersActive ? 'var(--color-primary)' : 'transparent',
                  color: isClientActiveUsersActive ? '#ffffff' : 'var(--text-secondary)',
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
                  {isClientActiveUsersActive ? (
                    <BsPersonFillCheck className="w-3.5 h-3.5" />
                  ) : (
                    <BsPersonCheck className="w-3.5 h-3.5" />
                  )}
                </div>
                <span
                  className={`whitespace-nowrap font-medium-12 transition-opacity duration-200 ${
                    collapsed ? 'opacity-0 pointer-events-none' : 'opacity-100'
                  } ${isClientActiveUsersActive ? 'font-bold-12 text-white' : ''}`}
                >
                  Active Users
                </span>
              </Link>
            </div>
          )}
        </div>
      </nav>
    </aside>
  );
}
