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

  const setPendingReviewsCount = (count: number) => {
    setNavCounts((prev) => ({
      ...prev,
      pendingReviewsCount: count > 0 ? count : undefined,
    }));
  };

  const decrementPendingReviews = () => {
    setNavCounts((prev) => {
      const current = prev.pendingReviewsCount ?? 0;
      const next = Math.max(0, current - 1);
      return {
        ...prev,
        pendingReviewsCount: next > 0 ? next : undefined,
      };
    });
  };

  const incrementPendingReviews = () => {
    setNavCounts((prev) => {
      const current = prev.pendingReviewsCount ?? 0;
      const next = current + 1;
      return {
        ...prev,
        pendingReviewsCount: next > 0 ? next : undefined,
      };
    });
  };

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
