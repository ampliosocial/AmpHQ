'use client';

import React, { useState } from 'react';

interface TouchesTrackerProps {
  touches: string[];
  onChange: (newTouches: string[]) => void;
  disabled?: boolean;
}

// 5-touch sequence intervals (in days from Day 1 / Touch 1)
const SEQUENCE_STEPS = [
  { step: 1, label: 'Touch 1', gapDays: 0, dayText: 'Day 1' },
  { step: 2, label: 'Touch 2', gapDays: 2, dayText: 'Day 3' },
  { step: 3, label: 'Touch 3', gapDays: 6, dayText: 'Day 7' },
  { step: 4, label: 'Touch 4', gapDays: 13, dayText: 'Day 14' },
  { step: 5, label: 'Touch 5', gapDays: 20, dayText: 'Day 21' },
];

export default function TouchesTracker({ touches = [], onChange, disabled = false }: TouchesTrackerProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  // Find the last logged touch (highest completed touch)
  let lastLoggedIdx = -1;
  for (let i = touches.length - 1; i >= 0; i--) {
    if (touches[i] && touches[i].trim().length > 0) {
      lastLoggedIdx = i;
      break;
    }
  }
  const lastLoggedDate = lastLoggedIdx !== -1 ? new Date(touches[lastLoggedIdx]) : null;

  const getStepDate = (stepIdx: number) => {
    // If this specific step is already logged, return its logged date
    if (touches[stepIdx] && touches[stepIdx].trim().length > 0) {
      return new Date(touches[stepIdx]);
    }
    // If not logged, calculate future due date based on the latest completed touch
    if (lastLoggedDate && lastLoggedIdx !== -1 && stepIdx > lastLoggedIdx) {
      const daysFromLast = SEQUENCE_STEPS[stepIdx].gapDays - SEQUENCE_STEPS[lastLoggedIdx].gapDays;
      const d = new Date(lastLoggedDate);
      d.setDate(d.getDate() + daysFromLast);
      return d;
    }
    return null;
  };

  const handleToggle = (index: number) => {
    if (disabled) return;
    const now = new Date().toISOString();
    
    // Check if the clicked index is already logged
    const isCurrentlyActive = Boolean(touches[index] && touches[index].trim().length > 0);
    const hasActiveAfter = touches.slice(index + 1).some((t) => t && t.trim().length > 0);

    if (isCurrentlyActive) {
      if (hasActiveAfter) {
        // If clicking an already completed touch with active touches after it (e.g. clicking 1 when 1..5 are active),
        // keep only up to this touch (i.e. only Touch 1 remains active)
        const newTouches = touches.slice(0, index + 1);
        onChange(newTouches);
        return;
      } else {
        // If clicking the current highest completed touch, untoggle it
        const newTouches = touches.slice(0, index);
        onChange(newTouches);
        return;
      }
    }

    // Otherwise, complete everything up to `index`
    // Any touch from 0..index that wasn't already logged gets logged as today (now)
    const newTouches = [...touches];
    while (newTouches.length <= index) {
      newTouches.push('');
    }

    for (let i = 0; i <= index; i++) {
      if (!newTouches[i] || newTouches[i].trim().length === 0) {
        newTouches[i] = now;
      }
    }

    // Truncate to index + 1
    onChange(newTouches.slice(0, index + 1));
  };

  // Active step info for hover tooltip
  const activeTooltip = hoveredIdx !== null ? SEQUENCE_STEPS[hoveredIdx] : null;
  const isHoveredCompleted = hoveredIdx !== null && Boolean(touches[hoveredIdx] && touches[hoveredIdx].trim().length > 0);
  const activeStepDate = hoveredIdx !== null ? getStepDate(hoveredIdx) : null;

  // Compute next due date (first un-logged step after last completed)
  const nextDueIdx = lastLoggedIdx < SEQUENCE_STEPS.length - 1 ? lastLoggedIdx + 1 : null;
  const nextDueDate = nextDueIdx !== null ? getStepDate(nextDueIdx) : null;

  const fmt = (d: Date) =>
    d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

  return (
    <div className="inline-flex flex-col gap-0.5">
      {/* Touch buttons row */}
      <div className="relative inline-flex items-center gap-1.5">
        {SEQUENCE_STEPS.map((stepConfig, idx) => {
          const isCompleted = Boolean(touches[idx] && touches[idx].trim().length > 0);
          const dateObj = getStepDate(idx);
          const formattedDate = dateObj
            ? dateObj.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
            : null;

          return (
            <button
              key={idx}
              type="button"
              disabled={disabled}
              onClick={() => handleToggle(idx)}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className={`w-4 h-4 rounded-[var(--radius-sm)] flex items-center justify-center text-[9px] font-bold transition-all cursor-pointer select-none ${
                disabled ? 'cursor-default' : 'hover:scale-110'
              }`}
              style={{
                backgroundColor: isCompleted ? 'var(--color-primary)' : 'var(--bg-app)',
                border: isCompleted ? '1px solid var(--color-primary)' : '1px solid var(--border-subtle)',
                color: isCompleted ? '#ffffff' : 'var(--text-muted)',
                boxShadow: isCompleted ? '0 1px 3px rgba(42, 86, 232, 0.25)' : 'none',
              }}
              title={
                isCompleted
                  ? `Touch ${idx + 1} Logged: ${formattedDate || ''}`
                  : formattedDate
                    ? `Touch ${idx + 1} (${stepConfig.dayText}) Due: ${formattedDate}`
                    : `Log Touch ${idx + 1} (${stepConfig.dayText})`
              }
            >
              {idx + 1}
            </button>
          );
        })}

        {/* Dynamic Floating Tooltip */}
        {hoveredIdx !== null && activeTooltip && (
          <div
            className="absolute left-0 bottom-full mb-1.5 z-30 px-2 py-1 rounded-[var(--radius-md)] border shadow-lg text-[10px] whitespace-nowrap animate-in fade-in duration-100 pointer-events-none"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <div className="flex items-center gap-1.5 font-medium">
              <span className="font-bold" style={{ color: 'var(--color-primary)' }}>Touch {activeTooltip.step}</span>
              <span style={{ color: 'var(--text-muted)' }}>•</span>
              <span className="text-[var(--text-secondary)]">{activeTooltip.dayText}</span>
              {activeStepDate && (
                <>
                  <span style={{ color: 'var(--text-muted)' }}>:</span>
                  <span
                    className="px-1 py-0.5 rounded font-semibold"
                    style={{
                      backgroundColor: isHoveredCompleted ? 'var(--bg-surface-hover)' : 'var(--color-primary-subtle)',
                      color: isHoveredCompleted ? 'var(--text-primary)' : 'var(--color-primary)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    {isHoveredCompleted ? 'Logged: ' : 'Due: '}
                    {activeStepDate.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
                  </span>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Last / Due date text row — only shown when at least one touch is logged */}
      {lastLoggedDate && (
        <div className="flex items-center gap-1.5 leading-none" style={{ fontSize: '9px' }}>
          <span style={{ color: 'var(--text-muted)' }}>
            Last:{' '}
            <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>
              {fmt(lastLoggedDate)}
            </span>
          </span>
          {nextDueDate && (
            <>
              <span style={{ color: 'var(--border-subtle)' }}>·</span>
              <span style={{ color: 'var(--text-muted)' }}>
                Due:{' '}
                <span
                  style={{
                    color: nextDueDate < new Date() ? '#ef4444' : 'var(--color-primary)',
                    fontWeight: 600,
                  }}
                >
                  {fmt(nextDueDate)}
                </span>
              </span>
            </>
          )}
        </div>
      )}
    </div>
  );
}
