'use client';

import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faEnvelope } from '@fortawesome/free-solid-svg-icons';
import { faLinkedin } from '@fortawesome/free-brands-svg-icons';

interface TouchesTrackerProps {
  touches: string[];
  linkedinTouches?: string[];
  onChange: (newTouches: string[]) => void;
  onLinkedinChange?: (newLinkedinTouches: string[]) => void;
  disabled?: boolean;
}

// 5-touch email sequence intervals (in days from Day 1 / Touch 1)
const EMAIL_SEQUENCE_STEPS = [
  { step: 1, label: 'Email 1', gapDays: 0, dayText: 'Day 1' },
  { step: 2, label: 'Email 2', gapDays: 2, dayText: 'Day 3' },
  { step: 3, label: 'Email 3', gapDays: 6, dayText: 'Day 7' },
  { step: 4, label: 'Email 4', gapDays: 13, dayText: 'Day 14' },
  { step: 5, label: 'Email 5', gapDays: 20, dayText: 'Day 21' },
];

// 3-touch linkedin sequence intervals
const LINKEDIN_SEQUENCE_STEPS = [
  { step: 1, label: 'LinkedIn 1', gapDays: 0, dayText: 'Day 1' },
  { step: 2, label: 'LinkedIn 2', gapDays: 3, dayText: 'Day 4' },
  { step: 3, label: 'LinkedIn 3', gapDays: 7, dayText: 'Day 8' },
];

export default function TouchesTracker({
  touches = [],
  linkedinTouches = [],
  onChange,
  onLinkedinChange,
  disabled = false,
}: TouchesTrackerProps) {
  const [mounted, setMounted] = useState(false);
  const [hoverInfo, setHoverInfo] = useState<{
    type: 'email' | 'linkedin';
    idx: number;
    top: number;
    left: number;
  } | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Email touches calculation
  let lastLoggedEmailIdx = -1;
  for (let i = touches.length - 1; i >= 0; i--) {
    if (touches[i] && touches[i].trim().length > 0) {
      lastLoggedEmailIdx = i;
      break;
    }
  }
  const lastLoggedEmailDate = lastLoggedEmailIdx !== -1 ? new Date(touches[lastLoggedEmailIdx]) : null;

  const getEmailStepDate = (stepIdx: number) => {
    if (touches[stepIdx] && touches[stepIdx].trim().length > 0) {
      return new Date(touches[stepIdx]);
    }
    if (lastLoggedEmailDate && lastLoggedEmailIdx !== -1 && stepIdx > lastLoggedEmailIdx) {
      const daysFromLast = EMAIL_SEQUENCE_STEPS[stepIdx].gapDays - EMAIL_SEQUENCE_STEPS[lastLoggedEmailIdx].gapDays;
      const d = new Date(lastLoggedEmailDate);
      d.setDate(d.getDate() + daysFromLast);
      return d;
    }
    return null;
  };

  const handleToggleEmail = (index: number) => {
    if (disabled) return;
    const now = new Date().toISOString();
    const isCurrentlyActive = Boolean(touches[index] && touches[index].trim().length > 0);
    const hasActiveAfter = touches.slice(index + 1).some((t) => t && t.trim().length > 0);

    if (isCurrentlyActive) {
      if (hasActiveAfter) {
        onChange(touches.slice(0, index + 1));
      } else {
        onChange(touches.slice(0, index));
      }
      return;
    }

    const newTouches = [...touches];
    while (newTouches.length <= index) {
      newTouches.push('');
    }
    for (let i = 0; i <= index; i++) {
      if (!newTouches[i] || newTouches[i].trim().length === 0) {
        newTouches[i] = now;
      }
    }
    onChange(newTouches.slice(0, index + 1));
  };

  // LinkedIn touches calculation
  let lastLoggedLiIdx = -1;
  for (let i = linkedinTouches.length - 1; i >= 0; i--) {
    if (linkedinTouches[i] && linkedinTouches[i].trim().length > 0) {
      lastLoggedLiIdx = i;
      break;
    }
  }
  const lastLoggedLiDate = lastLoggedLiIdx !== -1 ? new Date(linkedinTouches[lastLoggedLiIdx]) : null;

  const getLiStepDate = (stepIdx: number) => {
    if (linkedinTouches[stepIdx] && linkedinTouches[stepIdx].trim().length > 0) {
      return new Date(linkedinTouches[stepIdx]);
    }
    if (lastLoggedLiDate && lastLoggedLiIdx !== -1 && stepIdx > lastLoggedLiIdx) {
      const daysFromLast = LINKEDIN_SEQUENCE_STEPS[stepIdx].gapDays - LINKEDIN_SEQUENCE_STEPS[lastLoggedLiIdx].gapDays;
      const d = new Date(lastLoggedLiDate);
      d.setDate(d.getDate() + daysFromLast);
      return d;
    }
    return null;
  };

  const handleToggleLinkedin = (index: number) => {
    if (disabled || !onLinkedinChange) return;
    const now = new Date().toISOString();
    const isCurrentlyActive = Boolean(linkedinTouches[index] && linkedinTouches[index].trim().length > 0);
    const hasActiveAfter = linkedinTouches.slice(index + 1).some((t) => t && t.trim().length > 0);

    if (isCurrentlyActive) {
      if (hasActiveAfter) {
        onLinkedinChange(linkedinTouches.slice(0, index + 1));
      } else {
        onLinkedinChange(linkedinTouches.slice(0, index));
      }
      return;
    }

    const newTouches = [...linkedinTouches];
    while (newTouches.length <= index) {
      newTouches.push('');
    }
    for (let i = 0; i <= index; i++) {
      if (!newTouches[i] || newTouches[i].trim().length === 0) {
        newTouches[i] = now;
      }
    }
    onLinkedinChange(newTouches.slice(0, index + 1));
  };

  const showHover = (type: 'email' | 'linkedin', idx: number, e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setHoverInfo({
      type,
      idx,
      top: rect.top - 6,
      left: rect.left + rect.width / 2,
    });
  };

  const hideHover = () => {
    setHoverInfo(null);
  };

  return (
    <div className="inline-flex flex-col gap-1 py-0.5">
      {/* 1. Email Follow-up Row (5 touches) */}
      <div className="relative inline-flex items-center gap-1">
        {/* Gmail / Mail icon */}
        <div
          className="w-3.5 h-3.5 flex items-center justify-center flex-none"
          title="Email Outreach Follow-ups"
          style={{ color: '#EA4335' }}
        >
          <FontAwesomeIcon icon={faEnvelope} className="w-2.5 h-2.5" />
        </div>

        {/* 5 Email Touch Buttons */}
        <div className="flex items-center gap-1">
          {EMAIL_SEQUENCE_STEPS.map((stepConfig, idx) => {
            const isCompleted = Boolean(touches[idx] && touches[idx].trim().length > 0);
            const dateObj = getEmailStepDate(idx);
            const formattedDate = dateObj
              ? dateObj.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
              : null;

            return (
              <button
                key={idx}
                type="button"
                disabled={disabled}
                onClick={() => handleToggleEmail(idx)}
                onMouseEnter={(e) => showHover('email', idx, e)}
                onMouseLeave={hideHover}
                className={`w-3.5 h-3.5 rounded-[var(--radius-xs,2px)] flex items-center justify-center text-[8.5px] font-bold transition-all cursor-pointer select-none ${
                  disabled ? 'cursor-default' : 'hover:scale-110'
                }`}
                style={{
                  backgroundColor: isCompleted ? '#EA4335' : 'var(--bg-app)',
                  border: isCompleted ? '1px solid #EA4335' : '1px solid var(--border-subtle)',
                  color: isCompleted ? '#ffffff' : 'var(--text-muted)',
                  boxShadow: isCompleted ? '0 1px 3px rgba(234, 67, 53, 0.3)' : 'none',
                }}
                title={
                  isCompleted
                    ? `Email Touch ${idx + 1} Logged: ${formattedDate || ''}`
                    : formattedDate
                      ? `Email Touch ${idx + 1} (${stepConfig.dayText}) Due: ${formattedDate}`
                      : `Log Email Touch ${idx + 1} (${stepConfig.dayText})`
                }
              >
                {idx + 1}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. LinkedIn Follow-up Row (3 touches) */}
      <div className="relative inline-flex items-center gap-1">
        {/* LinkedIn icon */}
        <div
          className="w-3.5 h-3.5 flex items-center justify-center flex-none"
          title="LinkedIn Outreach Follow-ups"
          style={{ color: '#0A66C2' }}
        >
          <FontAwesomeIcon icon={faLinkedin} className="w-2.5 h-2.5" />
        </div>

        {/* 3 LinkedIn Touch Buttons */}
        <div className="flex items-center gap-1">
          {LINKEDIN_SEQUENCE_STEPS.map((stepConfig, idx) => {
            const isCompleted = Boolean(linkedinTouches[idx] && linkedinTouches[idx].trim().length > 0);
            const dateObj = getLiStepDate(idx);
            const formattedDate = dateObj
              ? dateObj.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
              : null;

            return (
              <button
                key={idx}
                type="button"
                disabled={disabled}
                onClick={() => handleToggleLinkedin(idx)}
                onMouseEnter={(e) => showHover('linkedin', idx, e)}
                onMouseLeave={hideHover}
                className={`w-3.5 h-3.5 rounded-[var(--radius-xs,2px)] flex items-center justify-center text-[8.5px] font-bold transition-all cursor-pointer select-none ${
                  disabled ? 'cursor-default' : 'hover:scale-110'
                }`}
                style={{
                  backgroundColor: isCompleted ? '#0A66C2' : 'var(--bg-app)',
                  border: isCompleted ? '1px solid #0A66C2' : '1px solid var(--border-subtle)',
                  color: isCompleted ? '#ffffff' : 'var(--text-muted)',
                  boxShadow: isCompleted ? '0 1px 3px rgba(10, 102, 194, 0.3)' : 'none',
                }}
                title={
                  isCompleted
                    ? `LinkedIn Touch ${idx + 1} Logged: ${formattedDate || ''}`
                    : formattedDate
                      ? `LinkedIn Touch ${idx + 1} (${stepConfig.dayText}) Due: ${formattedDate}`
                      : `Log LinkedIn Touch ${idx + 1} (${stepConfig.dayText})`
                }
              >
                {idx + 1}
              </button>
            );
          })}
        </div>
      </div>

      {/* Floating Portal Tooltip to guarantee top-layer visibility on hover */}
      {mounted &&
        hoverInfo &&
        createPortal(
          (() => {
            const isEmail = hoverInfo.type === 'email';
            const stepConfig = isEmail
              ? EMAIL_SEQUENCE_STEPS[hoverInfo.idx]
              : LINKEDIN_SEQUENCE_STEPS[hoverInfo.idx];
            const isCompleted = isEmail
              ? Boolean(touches[hoverInfo.idx] && touches[hoverInfo.idx].trim().length > 0)
              : Boolean(linkedinTouches[hoverInfo.idx] && linkedinTouches[hoverInfo.idx].trim().length > 0);
            const dateObj = isEmail ? getEmailStepDate(hoverInfo.idx) : getLiStepDate(hoverInfo.idx);
            const dateStr = dateObj
              ? dateObj.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
              : null;

            return (
              <div
                className="fixed z-[9999] px-2 py-1 rounded-[var(--radius-md)] border shadow-xl text-[10px] whitespace-nowrap animate-in fade-in duration-100 pointer-events-none -translate-x-1/2 -translate-y-full"
                style={{
                  top: `${hoverInfo.top}px`,
                  left: `${hoverInfo.left}px`,
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                  boxShadow: '0 8px 20px rgba(0,0,0,0.25)',
                }}
              >
                <div className="flex items-center gap-1.5 font-medium">
                  <span
                    className="font-bold"
                    style={{ color: isEmail ? '#EA4335' : '#0A66C2' }}
                  >
                    {stepConfig.label}
                  </span>
                  <span style={{ color: 'var(--text-muted)' }}>•</span>
                  <span className="text-[var(--text-secondary)]">{stepConfig.dayText}</span>
                  {dateStr && (
                    <>
                      <span style={{ color: 'var(--text-muted)' }}>:</span>
                      <span
                        className="px-1 py-0.5 rounded font-semibold"
                        style={{
                          backgroundColor: isCompleted ? 'var(--bg-surface-hover)' : isEmail ? 'rgba(234,67,53,0.12)' : 'rgba(10,102,194,0.12)',
                          color: isCompleted ? 'var(--text-primary)' : isEmail ? '#EA4335' : '#0A66C2',
                          border: '1px solid var(--border-subtle)',
                        }}
                      >
                        {isCompleted ? 'Logged: ' : 'Due: '}
                        {dateStr}
                      </span>
                    </>
                  )}
                </div>
              </div>
            );
          })(),
          document.body
        )}
    </div>
  );
}


