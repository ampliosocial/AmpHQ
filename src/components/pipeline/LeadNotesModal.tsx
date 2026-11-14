'use client';

import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { SFIcon, sfNoteText, sfXmark, type IconDefinition } from '@/components/icons';
import { splitPeopleLines, joinPeopleLines } from '@/lib/peopleNotes';

interface LeadNotesModalProps {
  isOpen: boolean;
  leadName: string;
  leadCompany?: string;
  initialNotes: string;
  readOnly?: boolean;
  title?: string;
  subtitle?: string;
  fieldLabel?: string;
  placeholder?: string;
  icon?: IconDefinition;
  /** Set aside the PEOPLE / HOST / CHANNEL TYPE lines (they show in People notes) and put them back on save. */
  hidePeopleLines?: boolean;
  onClose: () => void;
  onSave?: (notes: string) => Promise<void>;
}

export default function LeadNotesModal({
  isOpen,
  leadName,
  leadCompany,
  initialNotes,
  readOnly = false,
  title = 'Notes & Context',
  subtitle,
  fieldLabel = 'Prospect Notes & Talking Points',
  placeholder = 'Enter reference timestamps, talking points, hook ideas, custom outreach angles, or follow-up notes...',
  icon,
  hidePeopleLines = false,
  onClose,
  onSave,
}: LeadNotesModalProps) {
  const split = (raw: string) => (hidePeopleLines ? splitPeopleLines(raw) : { visible: raw, hidden: '' });
  const [notes, setNotes] = useState(() => split(initialNotes).visible);
  const [hiddenLines, setHiddenLines] = useState(() => split(initialNotes).hidden);
  const [loading, setLoading] = useState(false);

  // Sync state if initialNotes changes while open without cascading renders
  const [prevInitialNotes, setPrevInitialNotes] = useState(initialNotes);
  if (initialNotes !== prevInitialNotes) {
    setPrevInitialNotes(initialNotes);
    setNotes(split(initialNotes || '').visible);
    setHiddenLines(split(initialNotes || '').hidden);
  }

  if (!isOpen) return null;
  if (typeof document === 'undefined') return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly || !onSave) return;
    setLoading(true);
    try {
      await onSave(hidePeopleLines ? joinPeopleLines(hiddenLines, notes) : notes);
      onClose();
    } finally {
      setLoading(false);
    }
  };

  const modalContent = (
    <div className="amp-modal-scrim fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
      <div
        className="amp-modal w-full max-w-3xl max-h-[calc(100vh-2rem)] flex flex-col rounded-[var(--radius-lg)] border shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {/* Header */}
        <div
          className="amp-modal-head flex items-center justify-between p-4 border-b"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-2.5">
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center"
              style={{
                backgroundColor: 'var(--color-primary-subtle)',
                color: 'var(--color-primary)',
              }}
            >
              <SFIcon icon={icon || sfNoteText} className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                {title}
              </h2>
              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {subtitle || `${leadName}${leadCompany ? ` (${leadCompany})` : ''}`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <SFIcon icon={sfXmark} className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-4 space-y-3.5 flex-1 min-h-0 flex flex-col">
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
              {fieldLabel}
            </label>
            {readOnly ? (
              <div
                className="w-full text-[13.5px] p-4 border rounded-[var(--radius-md)] leading-relaxed select-text min-h-[140px] max-h-[65vh] overflow-y-auto whitespace-pre-wrap"
                style={{
                  backgroundColor: 'var(--bg-app)',
                  borderColor: 'var(--border-subtle)',
                  color: notes.trim() ? 'var(--text-primary)' : 'var(--text-muted)',
                }}
              >
                {notes.trim() || 'No content provided for this lead.'}
              </div>
            ) : (
              <textarea
                rows={18}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={placeholder}
                className="w-full text-[13.5px] p-4 border rounded-[var(--radius-md)] focus:outline-none focus:ring-1 leading-relaxed min-h-[260px] h-[60vh] max-h-[65vh] resize-y"
                style={{
                  backgroundColor: 'var(--bg-app)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
            )}
            {hidePeopleLines && hiddenLines && (
              <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                The people lines (PEOPLE, HOST, CHANNEL TYPE) are kept out of this view; they show in People notes and stay saved.
              </p>
            )}
            {readOnly && (
              <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                View-only mode on the Editors table.
              </p>
            )}
          </div>

          {/* Action Buttons */}
          <div
            className="flex items-center justify-end gap-2 pt-3 border-t"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 border rounded-[var(--radius-md)] text-xs font-semibold cursor-pointer hover:bg-[var(--bg-surface-hover)]"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              {readOnly ? 'Close' : 'Cancel'}
            </button>
            {!readOnly && onSave && (
              <button
                type="submit"
                disabled={loading}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-[var(--radius-md)] text-xs font-semibold text-white cursor-pointer hover:opacity-90 disabled:opacity-50"
                style={{ backgroundColor: 'var(--color-primary)' }}
              >
                
                <span>{loading ? 'Saving...' : 'Save Notes'}</span>
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
