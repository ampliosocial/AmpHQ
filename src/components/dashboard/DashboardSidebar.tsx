'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faChartSimple,
  faTableColumns,
  faChevronLeft,
  faBars,
} from '@fortawesome/free-solid-svg-icons';

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

export default function DashboardSidebar({ collapsed, onToggle }: SidebarProps) {
  const pathname = usePathname();

  const navItems = [
    { label: 'Dashboard', href: '/dashboard', icon: faChartSimple },
    { label: 'Lead Pipeline', href: '/dashboard/pipeline', icon: faTableColumns },
  ];

  return (
    <aside
      className="fixed top-0 left-0 bottom-0 z-50 flex flex-col border-r transition-all duration-200"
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
                G
              </div>
              <span
                style={{
                  fontSize: 'var(--text-sm)',
                  fontWeight: 'var(--font-extrabold)',
                  color: 'var(--text-primary)',
                  letterSpacing: '-0.01em',
                }}
              >
                Greenroom
              </span>
            </div>

            {/* Collapse Button on the Right */}
            <button
              type="button"
              onClick={onToggle}
              className="p-1.5 rounded-[var(--radius-sm)] transition-colors cursor-pointer flex items-center justify-center hover:bg-[var(--bg-surface-hover)]"
              style={{
                color: 'var(--text-secondary)',
              }}
              title="Collapse Sidebar"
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

      {/* Navigation Items (Only Dashboard and Lead Pipeline) */}
      <nav
        className="flex-1 overflow-y-auto"
        style={{
          padding: 'var(--space-2)',
          display: 'flex',
          flexDirection: 'column',
          gap: 'var(--space-1)',
        }}
      >
        {navItems.map((item) => {
          const isActive = pathname === item.href;

          return (
            <Link
              key={item.href}
              href={item.href}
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
                fontWeight: isActive ? 'var(--font-bold)' : 'var(--font-medium)',
                backgroundColor: isActive ? 'var(--color-primary-subtle)' : 'transparent',
                color: isActive ? 'var(--color-primary)' : 'var(--text-secondary)',
              }}
              onMouseEnter={(e) => {
                if (!isActive) {
                  e.currentTarget.style.backgroundColor = 'var(--bg-surface-hover)';
                  e.currentTarget.style.color = 'var(--text-primary)';
                }
              }}
              onMouseLeave={(e) => {
                if (!isActive) {
                  e.currentTarget.style.backgroundColor = 'transparent';
                  e.currentTarget.style.color = 'var(--text-secondary)';
                }
              }}
              title={collapsed ? item.label : undefined}
            >
              <FontAwesomeIcon icon={item.icon} className="w-3.5 h-3.5 flex-none" />
              {!collapsed && <span>{item.label}</span>}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
