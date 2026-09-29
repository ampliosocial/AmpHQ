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
  const count = touches.length;
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  // Compute scheduled dates based on Touch 1 timestamp
  const baseDate = touches[0] ? new Date(touches[0]) : null;

  const getStepDate = (gapDays: number) => {
    if (!baseDate) return null;
    const d = new Date(baseDate);
    d.setDate(d.getDate() + gapDays);
    return d;
  };

  const handleToggle = (index: number) => {
    if (disabled) return;
    const now = new Date().toISOString();
    let newTouches = [...touches];

    if (index < count) {
      // If clicking already completed dot, truncate to index
      newTouches = newTouches.slice(0, index);
    } else {
      // Complete up to this index
      while (newTouches.length <= index) {
        newTouches.push(now);
      }
    }
    onChange(newTouches);
  };

  // Active step info for hover tooltip
  const activeTooltip = hoveredIdx !== null ? SEQUENCE_STEPS[hoveredIdx] : null;
  const activeStepScheduledDate = activeTooltip ? getStepDate(activeTooltip.gapDays) : null;

  return (
    <div className="relative inline-flex items-center gap-1.5">
      {SEQUENCE_STEPS.map((stepConfig, idx) => {
        const isCompleted = idx < count;
        const loggedDate = touches[idx] ? new Date(touches[idx]) : null;
        const scheduledDate = getStepDate(stepConfig.gapDays);

        const formattedDate = loggedDate
          ? loggedDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
          : scheduledDate
            ? scheduledDate.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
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
                ? `Touch ${idx + 1} Logged: ${loggedDate ? loggedDate.toLocaleDateString() : ''}`
                : scheduledDate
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
            {activeStepScheduledDate && (
              <>
                <span style={{ color: 'var(--text-muted)' }}>:</span>
                <span className="px-1 py-0.5 rounded bg-[var(--color-primary-subtle)] text-[var(--color-primary)] font-semibold">
                  {activeStepScheduledDate.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
                </span>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
