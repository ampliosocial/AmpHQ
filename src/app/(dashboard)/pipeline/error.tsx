'use client';

import { useEffect } from 'react';
import { Button } from '@/components/ui/Button';

export default function PipelineError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Pipeline page error:', error);
  }, [error]);

  return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="flex flex-col items-center gap-4 max-w-md text-center">
        <div className="text-4xl">⚠️</div>
        <h2 className="heading-bold-20 text-[var(--text-primary)]">Something went wrong</h2>
        <p className="font-regular-14 text-[var(--text-muted)]">
          {error.message || 'Failed to load pipeline. Please try again.'}
        </p>
        <Button onClick={reset} variant="primary">
          Try again
        </Button>
      </div>
    </div>
  );
}
