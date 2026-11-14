'use client';

import React, { useState, useEffect } from 'react';
import DashboardSidebar from '@/components/dashboard/DashboardSidebar';
import DashboardNavbar from '@/components/dashboard/DashboardNavbar';
import NavProgress from '@/components/dashboard/NavProgress';
import { UserRole } from '@/types/crm';

interface ClientLayoutProps {
  children: React.ReactNode;
  username: string;
  displayName?: string;
  email: string;
  userRole?: UserRole;
  canManageUsers?: boolean;
}

export default function DashboardClientLayout({
  children,
  username,
  displayName,
  email,
  canManageUsers = true,
}: ClientLayoutProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Auto-close mobile drawer on window resize to desktop
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 768) {
        setMobileOpen(false);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return (
    <div
      className="min-h-screen flex"
      style={{ backgroundColor: 'var(--bg-main)' }}
    >
      <NavProgress />

      {/* Mobile Backdrop Overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-40 md:hidden backdrop-blur-xs transition-opacity duration-200"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Background Sidebar Layer */}
      <DashboardSidebar
        collapsed={collapsed}
        onToggle={() => setCollapsed(!collapsed)}
        mobileOpen={mobileOpen}
        onMobileClose={() => setMobileOpen(false)}
        canManageUsers={canManageUsers}
      />

      {/* Fixed Floating Operational Container Area */}
      <div
        className={`flex-1 flex flex-col h-screen min-w-0 w-full transition-all duration-300 ease-in-out ${collapsed ? 'md:pl-[48px]' : 'md:pl-[240px]'
          } pl-0 p-3 md:in-data-[find-panel=open]:pr-[388px]`}
      >
        {/* Floating Operational Stage Container (Fixed Outer Shell) */}
        <div className="flex-1 flex flex-col min-h-0 w-full overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-surface)] rounded-[var(--radius-card,20px)] shadow-sm transition-colors">
          {/* Pinned Navbar at the Top of Operational Container */}
          <DashboardNavbar
            username={username}
            displayName={displayName}
            email={email}
            collapsed={collapsed}
            onOpenMobileSidebar={() => setMobileOpen(true)}
          />

          {/* Scrollable Operational Main Canvas */}
          <main className="flex-1 w-full min-w-0 overflow-y-auto overflow-x-hidden p-4 sm:p-5 md:p-6 in-data-[find-panel=pill]:pb-20">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
