'use client';

import React, { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import ClientPortalSidebar from '@/components/portal/ClientPortalSidebar';
import ClientPortalNavbar from '@/components/portal/ClientPortalNavbar';
import { PortalCountsProvider, usePortalCounts, PortalNavCounts } from '@/context/PortalCountsContext';

interface ClientPortalClientLayoutProps {
  children: React.ReactNode;
  companyName: string;
  clientName: string;
  clientEmail: string;
  navCounts?: PortalNavCounts;
  basePath?: string;
  backHref?: string;
  backLabel?: string;
}

function ClientPortalLayoutInner({
  children,
  companyName,
  clientName,
  clientEmail,
  basePath = '/portal',
  backHref,
  backLabel,
}: Omit<ClientPortalClientLayoutProps, 'navCounts'>) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();
  const { navCounts } = usePortalCounts();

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
      {/* Mobile Backdrop Overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-40 md:hidden backdrop-blur-xs transition-opacity duration-200"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Background Sidebar Layer (Flush with var(--bg-main)) */}
      <ClientPortalSidebar
        collapsed={collapsed}
        onToggle={() => setCollapsed(!collapsed)}
        mobileOpen={mobileOpen}
        onMobileClose={() => setMobileOpen(false)}
        companyName={companyName}
        basePath={basePath}
        navCounts={navCounts}
      />

      {/* Fixed Floating Operational Container Area */}
      <div
        className={`flex-1 flex flex-col h-screen min-w-0 w-full transition-all duration-300 ease-in-out ${
          collapsed ? 'md:pl-[48px]' : 'md:pl-[240px]'
        } pl-0 p-3`}
      >
        {/* Floating Operational Stage Container (Fixed Outer Shell with rounded borders and bg-surface) */}
        <div
          className="flex-1 flex flex-col min-h-0 w-full overflow-hidden border"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            borderRadius: 'var(--radius-xl)',
          }}
        >
          {/* Pinned Navbar at the Top of Operational Container */}
          <ClientPortalNavbar
            companyName={companyName}
            clientName={clientName}
            clientEmail={clientEmail}
            onOpenMobileSidebar={() => setMobileOpen(true)}
            backHref={backHref}
            backLabel={backLabel}
          />

          {/* Scrollable Operational Main Canvas */}
          <main
            className={`flex-1 w-full min-w-0 ${
              pathname.includes('/communication')
                ? 'overflow-hidden p-0 h-full flex flex-col'
                : 'overflow-y-auto overflow-x-hidden p-4 sm:p-5 md:p-6'
            }`}
          >
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}

export default function ClientPortalClientLayout(props: ClientPortalClientLayoutProps) {
  return (
    <PortalCountsProvider initialCounts={props.navCounts} companyName={props.companyName}>
      <ClientPortalLayoutInner
        companyName={props.companyName}
        clientName={props.clientName}
        clientEmail={props.clientEmail}
        basePath={props.basePath}
        backHref={props.backHref}
        backLabel={props.backLabel}
      >
        {props.children}
      </ClientPortalLayoutInner>
    </PortalCountsProvider>
  );
}
