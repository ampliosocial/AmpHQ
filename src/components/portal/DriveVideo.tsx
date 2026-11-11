'use client';

import React, { useEffect, useRef, useState } from 'react';
import { drivePreviewUrl, driveThumbUrl } from '@/lib/driveLinks';

/**
 * Google Drive's video player, always laid out at a large size and then
 * scaled to fit the box. Drive switches to a cramped layout (a black band on
 * top and the controls pushed out of view) whenever its player is narrow, and
 * where that starts depends on the screen; rendering it wide and shrinking it
 * keeps Drive in its normal layout at every size.
 *
 * With `poster`, a still frame and a play button show first and the player
 * loads only when pressed (faster, and onStart tells us the video was played).
 */
const BASE = { landscape: { w: 960, h: 540 }, vertical: { w: 540, h: 960 } };

export default function DriveVideo({
  driveId,
  vertical = false,
  title,
  className = '',
  poster = false,
  onStart,
}: {
  driveId: string;
  vertical?: boolean;
  title: string;
  className?: string;
  poster?: boolean;
  onStart?: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  const [started, setStarted] = useState(!poster);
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
      {!started ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={driveThumbUrl(driveId, 1280)}
            alt=""
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <button
            type="button"
            onClick={() => {
              setStarted(true);
              onStart?.();
            }}
            aria-label="Play video"
            className="absolute inset-0 m-auto w-16 h-16 rounded-full bg-[#fffaf5]/95 text-[#323231] text-xl grid place-items-center shadow-lg transition-transform duration-150 hover:scale-105 active:scale-95 cursor-pointer"
          >
            ▶
          </button>
        </>
      ) : (
        scale > 0 && (
          <iframe
            src={drivePreviewUrl(driveId)}
            title={title}
            allow="autoplay; fullscreen"
            allowFullScreen
            className="absolute left-0 top-0 border-0 origin-top-left"
            style={{ width: base.w, height: base.h, transform: `scale(${scale})` }}
          />
        )
      )}
    </div>
  );
}
