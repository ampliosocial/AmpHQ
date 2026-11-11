'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { APP_CONFIG } from '@/lib/constants';
import { Logo } from '@/components/ui/Logo';
import {
  SFIcon,
  sfHouse,
  sfCalendar,
  sfCheckmarkCircle,
  sfArchivebox,
  sfCreditcard,
  sfGift,
  sfChevronLeft,
  sfLine3Horizontal,
  sfBuilding,
} from '@/components/icons';

import { useRouter } from 'next/navigation';
import { usePortalLoading } from '@/context/PortalLoadingContext';
import { usePortalCounts } from '@/context/PortalCountsContext';

interface ClientPortalSidebarProps {
  collapsed: boolean;
  onToggle: () => void;
  mobileOpen: boolean;
  onMobileClose: () => void;
  companyName: string;
  basePath?: string;
  clientMode?: boolean;
  navCounts?: {
    pendingReviewsCount?: number;
    upcomingDeadlinesCount?: number;
    pendingInvoicesCount?: number;
  };
}

/** A client login sees only these: no reviews/approvals, billing or referrals. */
const CLIENT_NAV = ['Overview', 'Content Calendar', 'Files & Deliverables'];

export const getPortalNavItems = (
  navCounts?: ClientPortalSidebarProps['navCounts'],
  basePath: string = '/portal',
  clientMode = false
) =>
  allPortalNavItems(navCounts, basePath)
    .filter((item) => !clientMode || CLIENT_NAV.includes(item.name))
    .map((item) => (clientMode && item.name === 'Files & Deliverables' ? { ...item, name: 'All Downloads' } : item));

const allPortalNavItems = (navCounts?: ClientPortalSidebarProps['navCounts'], basePath: string = '/portal') => [
  {
    name: 'Overview',
    href: basePath,
    icon: sfHouse,
    badge: undefined,
  },
  {
    name: 'Content Calendar',
    href: `${basePath}/content-calendar`,
    icon: sfCalendar,
    badge: undefined,
  },
  {
    name: 'Reviews & Approvals',
    href: `${basePath}/reviews`,
    icon: sfCheckmarkCircle,
    badge: navCounts?.pendingReviewsCount ? `${navCounts.pendingReviewsCount} New` : undefined,
  },
  {
    name: 'Files & Deliverables',
    href: `${basePath}/files`,
    icon: sfArchivebox,
    badge: undefined,
  },
  {
    name: 'Billing & Payments',
    href: `${basePath}/billing`,
    icon: sfCreditcard,
    badge: navCounts?.pendingInvoicesCount ? 'Due' : undefined,
  },
  {
    name: 'Refer & Discounts',
    href: `${basePath}/refer-and-discounts`,
    icon: sfGift,
    badge: undefined,
  },
];

export default function ClientPortalSidebar({
  collapsed,
  onToggle,
  mobileOpen,
  onMobileClose,
  companyName,
  basePath = '/portal',
  clientMode = false,
  navCounts: propsNavCounts,
}: ClientPortalSidebarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { startNavigation } = usePortalLoading();
  const contextCounts = usePortalCounts();
  const activeNavCounts = contextCounts?.navCounts ?? propsNavCounts;
  const navItems = getPortalNavItems(activeNavCounts, basePath, clientMode);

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
            className="w-8 h-8 rounded-[var(--radius-sm)] flex items-center justify-center flex-none shadow-sm overflow-hidden"
            style={{
              backgroundColor: 'var(--color-primary)',
              color: 'var(--color-button-text)',
            }}
          >
            <Logo size={18} fill="#ffffff" />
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
            <span className="text-[10px] font-bold text-[var(--color-primary)] truncate flex items-center gap-1"><SFIcon icon={sfBuilding} className="w-2.5 h-2.5 shrink-0" />{companyName || 'Client Portal'}</span>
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
          ><SFIcon icon={sfChevronLeft} className="w-3.5 h-3.5" /></button>
        ) : (
          <button
            type="button"
            onClick={onToggle}
            className="w-8 h-8 rounded-[var(--radius-sm)] flex items-center justify-center transition-colors cursor-pointer hover:bg-[var(--bg-surface-hover)] mx-auto"
            style={{
              color: 'var(--text-secondary)',
            }}
            title="Expand Sidebar"
          ><SFIcon icon={sfLine3Horizontal} className="w-4 h-4" /></button>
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
              onClick={(e) => {
                onMobileClose();
                if (!isActive) {
                  e.preventDefault();
                  startNavigation(() => {
                    router.push(item.href);
                  });
                }
              }}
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
              <div className="w-4 h-4 flex-none flex items-center justify-center"><SFIcon icon={item.icon} className={`w-3.5 h-3.5 ${isActive ? "text-white" : "text-[var(--text-secondary)]"}`} /></div>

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
