'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { APP_CONFIG } from '@/lib/constants';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faHouse,
  faFolderOpen,
  faCalendarDays,
  faCircleCheck,
  faBoxArchive,
  faComments,
  faCreditCard,
  faRocket,
} from '@fortawesome/free-solid-svg-icons';
import {
  BsChevronLeft,
  BsList,
  BsBuilding,
} from 'react-icons/bs';

import { usePortalCounts } from '@/context/PortalCountsContext';

interface ClientPortalSidebarProps {
  collapsed: boolean;
  onToggle: () => void;
  mobileOpen: boolean;
  onMobileClose: () => void;
  companyName: string;
  basePath?: string;
  navCounts?: {
    projectsCount?: number;
    pendingReviewsCount?: number;
    upcomingDeadlinesCount?: number;
    unreadMessagesCount?: number;
    pendingInvoicesCount?: number;
    onboardingProgress?: string;
  };
}

export const getPortalNavItems = (navCounts?: ClientPortalSidebarProps['navCounts'], basePath: string = '/portal') => [
  {
    name: 'Overview',
    href: basePath,
    icon: faHouse,
    badge: undefined,
  },
  {
    name: 'Track Projects',
    href: `${basePath}/projects`,
    icon: faFolderOpen,
    badge: navCounts?.projectsCount !== undefined ? String(navCounts.projectsCount) : undefined,
  },
  {
    name: 'Content Calendar',
    href: `${basePath}/content-calendar`,
    icon: faCalendarDays,
    badge: undefined,
  },
  {
    name: 'Reviews & Approvals',
    href: `${basePath}/reviews`,
    icon: faCircleCheck,
    badge: navCounts?.pendingReviewsCount ? `${navCounts.pendingReviewsCount} New` : undefined,
  },
  {
    name: 'Files & Deliverables',
    href: `${basePath}/files`,
    icon: faBoxArchive,
    badge: undefined,
  },
  {
    name: 'Communication',
    href: `${basePath}/communication`,
    icon: faComments,
    badge: navCounts?.unreadMessagesCount ? String(navCounts.unreadMessagesCount) : undefined,
  },
  {
    name: 'Billing & Payments',
    href: `${basePath}/billing`,
    icon: faCreditCard,
    badge: navCounts?.pendingInvoicesCount ? 'Due' : undefined,
  },
  {
    name: 'Onboarding',
    href: `${basePath}/onboarding`,
    icon: faRocket,
    badge: navCounts?.onboardingProgress || 'In Progress',
  },
];

export default function ClientPortalSidebar({
  collapsed,
  onToggle,
  mobileOpen,
  onMobileClose,
  companyName,
  basePath = '/portal',
  navCounts: propsNavCounts,
}: ClientPortalSidebarProps) {
  const pathname = usePathname();
  const contextCounts = usePortalCounts();
  const activeNavCounts = contextCounts?.navCounts ?? propsNavCounts;
  const navItems = getPortalNavItems(activeNavCounts, basePath);

  return (
    <aside
      className={`fixed top-0 left-0 bottom-0 z-30 flex flex-col transition-[width,padding] duration-300 ease-in-out select-none ${
        collapsed ? 'p-2' : 'p-3'
      } ${
        mobileOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full md:translate-x-0'
      }`}
      style={{
        width: collapsed ? '48px' : '240px',
        backgroundColor: 'var(--bg-main)',
        color: 'var(--color-text-nav)',
      }}
    >
      {/* Brand & Toggle Header (Exact match to internal portal) */}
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
          <div className="flex flex-col min-w-0">
            <span
              className="text-sm font-extrabold tracking-tight whitespace-nowrap truncate"
              style={{
                color: 'var(--color-text-nav)',
              }}
            >
              {APP_CONFIG.productName}
            </span>
            <span className="text-[10px] font-bold text-[var(--color-primary)] truncate flex items-center gap-1">
              <BsBuilding className="w-2.5 h-2.5 shrink-0" />
              {companyName || 'Client Portal'}
            </span>
          </div>
        </div>

        {/* Toggle Button: chevron on right when expanded; list icon centered when collapsed */}
        {!collapsed ? (
          <button
            type="button"
            onClick={mobileOpen ? onMobileClose : onToggle}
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
            className="w-8 h-8 rounded-[var(--radius-sm)] flex items-center justify-center transition-colors cursor-pointer hover:bg-[var(--bg-surface-hover)] mx-auto"
            style={{
              color: 'var(--text-secondary)',
            }}
            title="Expand Sidebar"
          >
            <BsList className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Navigation Items (Exact match to internal portal layout) */}
      <nav className="flex-1 overflow-y-auto overflow-x-hidden pt-4 mt-1.5 flex flex-col gap-1.5">
        {navItems.map((item) => {
          const isActive =
            item.href === basePath
              ? pathname === basePath
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={true}
              onClick={onMobileClose}
              className="flex items-center w-full h-8 px-2.5 gap-2 rounded-[var(--small-BorderRadius)] text-xs transition-colors cursor-pointer overflow-hidden font-medium-12 select-none"
              style={{
                backgroundColor: isActive ? 'var(--color-primary)' : 'transparent',
                color: isActive ? '#ffffff' : 'var(--text-secondary)',
              }}
              onMouseEnter={(e) => {
                if (!isActive) {
                  e.currentTarget.style.backgroundColor = 'var(--bg-surface-hover)';
                }
              }}
              onMouseLeave={(e) => {
                if (!isActive) {
                  e.currentTarget.style.backgroundColor = 'transparent';
                }
              }}
              title={collapsed ? item.name : undefined}
            >
              <div className="w-4 h-4 flex-none flex items-center justify-center">
                <FontAwesomeIcon
                  icon={item.icon}
                  className={`w-3.5 h-3.5 ${isActive ? 'text-white' : 'text-[var(--text-secondary)]'}`}
                />
              </div>

              <span
                className={`flex-1 whitespace-nowrap font-medium-12 truncate transition-opacity duration-200 ${
                  collapsed ? 'opacity-0 pointer-events-none' : 'opacity-100'
                } ${isActive ? 'font-bold-12 text-white' : ''}`}
              >
                {item.name}
              </span>

              {!collapsed && item.badge && (
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold shrink-0 ${
                    isActive
                      ? 'bg-white/25 text-white'
                      : 'bg-[var(--color-primary)]/15 text-[var(--color-primary)]'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
