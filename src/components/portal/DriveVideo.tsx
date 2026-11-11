'use client';

import React from 'react';
import { drivePreviewUrl } from '@/lib/driveLinks';

/**
 * Google Drive's video player inside a frame at the video's exact shape.
 * Drive adds a black band above the video when its player is narrower than
 * about 560px, so callers give it at least that much room on desktop.
 */

export default function DriveVideo({
  driveId,
  vertical = false,
  title,
  className = '',
}: {
  driveId: string;
  vertical?: boolean;
  title: string;
  className?: string;
}) {
  return (
    <div
      className={`relative w-full overflow-hidden rounded-xl bg-black ${vertical ? 'max-w-[300px] mx-auto' : ''} ${className}`}
      style={{ paddingTop: vertical ? '177.78%' : '56.25%' }}
    >
      <iframe
        src={drivePreviewUrl(driveId)}
        title={title}
        allow="autoplay; fullscreen"
        allowFullScreen
        loading="lazy"
        className="absolute inset-0 w-full h-full border-0"
      />
    </div>
  );
}
