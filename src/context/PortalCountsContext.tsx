'use client';

import React, { createContext, useContext, useState } from 'react';

export interface PortalNavCounts {
  projectsCount?: number;
  pendingReviewsCount?: number;
  upcomingDeadlinesCount?: number;
  unreadMessagesCount?: number;
  pendingInvoicesCount?: number;
  onboardingProgress?: string;
}

interface PortalCountsContextType {
  navCounts: PortalNavCounts;
  setPendingReviewsCount: (count: number) => void;
  decrementPendingReviews: () => void;
  incrementPendingReviews: () => void;
}

const PortalCountsContext = createContext<PortalCountsContextType | undefined>(undefined);

export function PortalCountsProvider({
  initialCounts,
  companyName,
  children,
}: {
  initialCounts?: PortalNavCounts;
  companyName?: string;
  children: React.ReactNode;
}) {
  const [navCounts, setNavCounts] = useState<PortalNavCounts>(initialCounts || {});

  // Clean up any legacy localStorage review remnants on mount
  React.useEffect(() => {
    if (!companyName) return;
    try {
      const storageKey = `amphq_portal_reviews_${companyName.toLowerCase().replace(/[^a-z0-9]/g, '_')}`;
      localStorage.removeItem(storageKey);
    } catch {
      // ignore
    }
  }, [companyName]);

  const setPendingReviewsCount = React.useCallback((count: number) => {
    setNavCounts((prev) => {
      const nextVal = count > 0 ? count : undefined;
      if (prev.pendingReviewsCount === nextVal) return prev;
      return {
        ...prev,
        pendingReviewsCount: nextVal,
      };
    });
  }, []);

  const decrementPendingReviews = React.useCallback(() => {
    setNavCounts((prev) => {
      const current = prev.pendingReviewsCount ?? 0;
      const next = Math.max(0, current - 1);
      const nextVal = next > 0 ? next : undefined;
      if (prev.pendingReviewsCount === nextVal) return prev;
      return {
        ...prev,
        pendingReviewsCount: nextVal,
      };
    });
  }, []);

  const incrementPendingReviews = React.useCallback(() => {
    setNavCounts((prev) => {
      const current = prev.pendingReviewsCount ?? 0;
      const next = current + 1;
      const nextVal = next > 0 ? next : undefined;
      if (prev.pendingReviewsCount === nextVal) return prev;
      return {
        ...prev,
        pendingReviewsCount: nextVal,
      };
    });
  }, []);

  return (
    <PortalCountsContext.Provider
      value={{
        navCounts,
        setPendingReviewsCount,
        decrementPendingReviews,
        incrementPendingReviews,
      }}
    >
      {children}
    </PortalCountsContext.Provider>
  );
}

export function usePortalCounts() {
  const ctx = useContext(PortalCountsContext);
  if (!ctx) {
    return {
      navCounts: {},
      setPendingReviewsCount: () => {},
      decrementPendingReviews: () => {},
      incrementPendingReviews: () => {},
    };
  }
  return ctx;
}
