'use client';

import React, { useEffect, useRef, useState } from 'react';

/**
 * A small pop-up at the bottom of the screen that confirms a save
 * ("Deliverable saved") or explains why it failed.
 * Call notify() from anywhere in the browser; <SaveToaster /> shows it.
 */
type Kind = 'success' | 'error';
const EVENT = 'amp:toast';

export function notify(message: string, kind: Kind = 'success') {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { message, kind } }));
}

export function SaveToaster() {
  const [toast, setToast] = useState<{ id: number; message: string; kind: Kind } | null>(null);
  const [visible, setVisible] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const onToast = (e: Event) => {
      const { message, kind } = (e as CustomEvent<{ message: string; kind: Kind }>).detail;
      setToast({ id: Date.now(), message, kind });
      setVisible(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setVisible(false), kind === 'error' ? 5000 : 2600);
    };
    window.addEventListener(EVENT, onToast);
    return () => {
      window.removeEventListener(EVENT, onToast);
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  if (!toast) return null;
  const ok = toast.kind === 'success';
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed left-1/2 bottom-6 z-[70] pointer-events-none"
      style={{
        transform: `translate(-50%, ${visible ? '0' : '12px'})`,
        opacity: visible ? 1 : 0,
        transition: 'transform 220ms cubic-bezier(.23,1,.32,1), opacity 180ms ease',
      }}
    >
      <div
        className="pointer-events-auto flex items-center gap-2.5 pl-2 pr-4 py-2 rounded-full shadow-lg text-[13px] font-medium"
        style={{ background: ok ? '#323231' : '#b4413a', color: '#fffaf5' }}
      >
        <span
          className="w-6 h-6 rounded-full grid place-items-center text-[12px] font-bold"
          style={{ background: ok ? 'rgba(47,122,82,.95)' : 'rgba(255,250,245,.2)' }}
          aria-hidden
        >
          {ok ? '✓' : '!'}
        </span>
        {toast.message}
      </div>
    </div>
  );
}
