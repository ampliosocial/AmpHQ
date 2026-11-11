'use client';

import React, { useEffect, useRef, useState } from 'react';
import { drivePreviewUrl } from '@/lib/driveLinks';

/**
 * Google Drive's video player, always laid out at a large size and then
 * scaled to fit the box. Drive switches to a cramped layout (a black band on
 * top and the controls pushed out of view) whenever its player is narrow, and
 * where that starts depends on the screen; rendering it wide and shrinking it
 * keeps Drive in its normal layout at every size.
 */
const BASE = { landscape: { w: 960, h: 540 }, vertical: { w: 540, h: 960 } };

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
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  const base = vertical ? BASE.vertical : BASE.landscape;

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setScale(el.clientWidth / base.w);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [base.w]);

  return (
    <div
      ref={box}
      className={`relative w-full overflow-hidden rounded-xl bg-black ${vertical ? 'max-w-[320px] mx-auto' : ''} ${className}`}
      style={{ aspectRatio: `${base.w} / ${base.h}` }}
    >
      {scale > 0 && (
        <iframe
          src={drivePreviewUrl(driveId)}
          title={title}
          allow="autoplay; fullscreen"
          allowFullScreen
          className="absolute left-0 top-0 border-0 origin-top-left"
          style={{ width: base.w, height: base.h, transform: `scale(${scale})` }}
        />
      )}
    </div>
  );
}
