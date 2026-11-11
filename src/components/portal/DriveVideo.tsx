'use client';

import React from 'react';
import { drivePreviewUrl } from '@/lib/driveLinks';

/**
 * Google Drive's video player inside a frame. Drive puts a black bar of about
 * 56px above the video, so the frame is made that much taller than the video
 * itself; otherwise the bottom of the video and its controls get cut off.
 */
const DRIVE_BAR_PX = 56;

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
      style={{ paddingTop: `calc(${vertical ? '177.78%' : '56.25%'} + ${DRIVE_BAR_PX}px)` }}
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
