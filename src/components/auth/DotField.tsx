'use client';

import React, { useEffect, useRef } from 'react';

/**
 * Halftone dot field in the style of the Amplio Social website.
 * Dots swell gently around the pointer and fade towards the edges.
 * It only redraws when the pointer moves (and eases back once), so it costs
 * nothing while idle. Falls back to a static field for reduced motion.
 */
/** `rgb`: the dot colour as "r, g, b" (Feelz blue on the light sign-in page). */
export default function DotField({ rgb = "36, 103, 184" }: { rgb?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const GAP = 16;
    let width = 0;
    let height = 0;
    let dpr = 1;
    const target = { x: -9999, y: -9999 };
    const pointer = { x: -9999, y: -9999 };
    let frame = 0;

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw();
    };

    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      const cx = width / 2;
      const cy = height / 2;
      const maxD = Math.hypot(cx, cy);
      for (let y = GAP / 2; y < height; y += GAP) {
        for (let x = GAP / 2; x < width; x += GAP) {
          // Base: stronger towards the edges (like the site's halftone frame)
          const edge = Math.min(1, Math.hypot(x - cx, y - cy) / maxD);
          let r = 0.35 + edge * 1.25;
          let a = 0.06 + edge * 0.22;
          // Pointer: a soft swell
          const d = Math.hypot(x - pointer.x, y - pointer.y);
          if (d < 180) {
            const k = 1 - d / 180;
            r += k * k * 2.2;
            a += k * 0.35;
          }
          ctx.fillStyle = `rgba(${rgb}, ${Math.min(a, 0.7)})`;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    const tick = () => {
      // Ease the swell towards the pointer for a smooth trail
      pointer.x += (target.x - pointer.x) * 0.18;
      pointer.y += (target.y - pointer.y) * 0.18;
      draw();
      if (Math.abs(target.x - pointer.x) > 0.5 || Math.abs(target.y - pointer.y) > 0.5) {
        frame = requestAnimationFrame(tick);
      } else {
        frame = 0;
      }
    };

    const onMove = (e: PointerEvent) => {
      if (reduceMotion) return;
      target.x = e.clientX;
      target.y = e.clientY;
      if (pointer.x < -1000) {
        pointer.x = target.x;
        pointer.y = target.y;
      }
      if (!frame) frame = requestAnimationFrame(tick);
    };
    const onLeave = () => {
      target.x = -9999;
      target.y = -9999;
      pointer.x = -9999;
      pointer.y = -9999;
      draw();
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
    };
  }, [rgb]);

  return <canvas ref={canvasRef} className="absolute inset-0 pointer-events-none" aria-hidden />;
}
