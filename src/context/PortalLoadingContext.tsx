'use client';

import React, { createContext, useContext, useState, useTransition } from 'react';

interface PortalLoadingContextType {
  isNavigating: boolean;
  startNavigation: (callback: () => void) => void;
  setManualLoading: (loading: boolean) => void;
}

const PortalLoadingContext = createContext<PortalLoadingContextType>({
  isNavigating: false,
  startNavigation: (cb) => cb(),
  setManualLoading: () => {},
});

export function PortalLoadingProvider({ children }: { children: React.ReactNode }) {
  const [isPending, startTransition] = useTransition();
  const [manualLoading, setManualLoading] = useState(false);

  const isNavigating = isPending || manualLoading;

  const startNavigation = (callback: () => void) => {
    startTransition(() => {
      callback();
    });
  };

  return (
    <PortalLoadingContext.Provider
      value={{
        isNavigating,
        startNavigation,
        setManualLoading,
      }}
    >
      {/* Top Slim Hardware-Accelerated Progress Indicator */}
      <div
        className={`fixed top-0 left-0 right-0 z-50 h-[2.5px] pointer-events-none transition-opacity duration-300 ${
          isNavigating ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <div
          className="h-full bg-gradient-to-r from-[var(--color-primary)] via-emerald-400 to-[var(--color-primary)] animate-pulse"
          style={{
            boxShadow: '0 0 10px var(--color-primary), 0 0 5px var(--color-primary)',
            width: isNavigating ? '100%' : '0%',
            transition: 'width 300ms ease-in-out',
          }}
        />
      </div>

      {children}
    </PortalLoadingContext.Provider>
  );
}

export function usePortalLoading() {
  return useContext(PortalLoadingContext);
}
