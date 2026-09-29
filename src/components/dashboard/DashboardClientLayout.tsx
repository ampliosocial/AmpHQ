'use client';

import React, { useState, useEffect } from 'react';
import DashboardSidebar from '@/components/dashboard/DashboardSidebar';
import DashboardNavbar from '@/components/dashboard/DashboardNavbar';
import { UserRole } from '@/types/crm';

interface ClientLayoutProps {
  children: React.ReactNode;
  username: string;
  email: string;
  userRole?: UserRole;
  canManageUsers?: boolean;
}

export default function DashboardClientLayout({
  children,
  username,
  email,
  userRole = 'agency_owner',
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
    <div className="min-h-screen bg-[var(--bg-app)] text-[var(--text-primary)] flex">
      {/* Mobile Backdrop Overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-40 md:hidden backdrop-blur-xs transition-opacity duration-200"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Dynamic Collapsible & Responsive Sidebar */}
      <DashboardSidebar
        collapsed={collapsed}
        onToggle={() => setCollapsed(!collapsed)}
        mobileOpen={mobileOpen}
        onMobileClose={() => setMobileOpen(false)}
        canManageUsers={canManageUsers}
      />

      {/* Main Content Area that shifts smoothly with sidebar width on desktop */}
      <div
        className={`flex-1 flex flex-col min-h-screen min-w-0 w-full transition-all duration-200 ${
          collapsed ? 'md:ml-[60px]' : 'md:ml-[240px]'
        } ml-0`}
      >
        {/* Streamlined Top Navbar fixed at top */}
        <DashboardNavbar
          username={username}
          email={email}
          collapsed={collapsed}
          onOpenMobileSidebar={() => setMobileOpen(true)}
        />

        {/* Inner View Canvas with top padding for fixed navbar */}
        <main className="flex-1 w-full min-w-0 p-3 sm:p-4 md:p-6 pt-[64px] sm:pt-[68px] md:pt-[76px] overflow-x-hidden">
          {children}
        </main>
      </div>
    </div>
  );
}
