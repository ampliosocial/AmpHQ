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
      {children}
    </PortalLoadingContext.Provider>
  );
}

export function usePortalLoading() {
  return useContext(PortalLoadingContext);
}
