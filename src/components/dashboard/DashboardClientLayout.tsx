'use client';

import React, { useState } from 'react';
import DashboardSidebar from '@/components/dashboard/DashboardSidebar';
import DashboardNavbar from '@/components/dashboard/DashboardNavbar';

interface ClientLayoutProps {
  children: React.ReactNode;
  username: string;
  email: string;
}

export default function DashboardClientLayout({
  children,
  username,
  email,
}: ClientLayoutProps) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="min-h-screen bg-[var(--bg-app)] text-[var(--text-primary)] flex">
      {/* Dynamic Collapsible Sidebar */}
      <DashboardSidebar
        collapsed={collapsed}
        onToggle={() => setCollapsed(!collapsed)}
      />

      {/* Main Content Area that shifts smoothly with sidebar width */}
      <div
        className="flex-1 flex flex-col min-h-screen transition-all duration-200"
        style={{
          marginLeft: collapsed ? '60px' : '240px',
        }}
      >
        {/* Streamlined Top Navbar */}
        <DashboardNavbar username={username} email={email} />

        {/* Inner View Canvas */}
        <main
          className="flex-1 w-full"
          style={{
            paddingLeft: 'var(--space-6)',
            paddingRight: 'var(--space-6)',
            paddingTop: 'var(--space-4)',
            paddingBottom: 'var(--space-6)',
          }}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
