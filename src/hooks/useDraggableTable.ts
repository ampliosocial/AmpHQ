'use client';

import React from 'react';

export function useDraggableTable() {
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = React.useState<boolean>(false);
  const [hasOverflow, setHasOverflow] = React.useState<boolean>(false);
  const dragStartRef = React.useRef<{
    startX: number;
    scrollLeft: number;
    hasDragged: boolean;
  }>({ startX: 0, scrollLeft: 0, hasDragged: false });

  // Monitor element scroll dimensions to know if horizontal scrolling is needed
  React.useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const checkOverflow = () => {
      setHasOverflow(el.scrollWidth > el.clientWidth + 1);
    };

    checkOverflow();

    const resizeObserver = new ResizeObserver(() => {
      checkOverflow();
    });
    resizeObserver.observe(el);

    // Also observe the inner table if available
    const tableEl = el.querySelector('table');
    if (tableEl) {
      resizeObserver.observe(tableEl);
    }

    window.addEventListener('resize', checkOverflow);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener('resize', checkOverflow);
    };
  }, []);

  const handleMouseDown = React.useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    // Only drag on primary left click
    if (e.button !== 0) return;

    const container = scrollRef.current;
    if (!container) return;

    // Only allow drag if horizontal scrolling is needed
    if (container.scrollWidth <= container.clientWidth + 1) {
      return;
    }

    const target = e.target as HTMLElement | null;
    if (!target) return;

    // Do NOT drag if user clicked on interactive elements
    if (
      target.closest('button') ||
      target.closest('input') ||
      target.closest('select') ||
      target.closest('textarea') ||
      target.closest('a') ||
      target.closest('[role="button"]') ||
      target.closest('.interactive') ||
      target.closest('[data-no-drag]')
    ) {
      return;
    }

    // Do NOT drag if user is highlighting text
    const selection = window.getSelection();
    if (selection && selection.toString().length > 0) {
      return;
    }

    // Only allow drag if click landed on structural/empty area
    const isStructuralEmptyArea =
      target.tagName === 'TD' ||
      target.tagName === 'TR' ||
      target.tagName === 'TBODY' ||
      target.tagName === 'TABLE' ||
      target === container ||
      target.classList.contains('pipeline-grid-table');

    if (!isStructuralEmptyArea) {
      // If clicked inside a div/span inside a cell, check if it has non-empty text
      const text = target.innerText?.trim();
      if (text && text.length > 0) {
        return; // Normal text content - allow normal selection
      }
    }

    dragStartRef.current = {
      startX: e.pageX,
      scrollLeft: container.scrollLeft,
      hasDragged: false,
    };
    setIsDragging(true);
  }, []);

  React.useEffect(() => {
    if (!isDragging) return;

    const handleMouseMove = (e: MouseEvent) => {
      const container = scrollRef.current;
      if (!container) return;

      const deltaX = e.pageX - dragStartRef.current.startX;
      if (Math.abs(deltaX) > 3) {
        dragStartRef.current.hasDragged = true;
      }
      container.scrollLeft = dragStartRef.current.scrollLeft - deltaX;
    };

    const handleMouseUp = () => {
      setIsDragging(false);

      if (dragStartRef.current.hasDragged) {
        const preventClickCapture = (clickEvt: MouseEvent) => {
          clickEvt.stopPropagation();
          clickEvt.preventDefault();
        };
        window.addEventListener('click', preventClickCapture, { capture: true, once: true });
        setTimeout(() => {
          window.removeEventListener('click', preventClickCapture, { capture: true });
        }, 50);
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging]);

  return {
    scrollRef,
    isDragging,
    hasOverflow,
    handleMouseDown,
    containerProps: {
      ref: scrollRef,
      onMouseDown: handleMouseDown,
      className: `draggable-table-container ${hasOverflow ? 'has-overflow' : ''} ${isDragging ? 'is-dragging select-none' : ''}`,
      style: {
        userSelect: isDragging ? ('none' as const) : undefined,
        WebkitUserSelect: isDragging ? ('none' as const) : undefined,
      },
    },
  };
}
