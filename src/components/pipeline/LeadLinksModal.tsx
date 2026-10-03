'use client';

import React, { useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faXmark,
  faLink,
  faCheck,
  faArrowUpRightFromSquare,
} from '@fortawesome/free-solid-svg-icons';
import { sanitizeUrlValue } from '@/lib/constants';

interface LeadLinksModalProps {
  isOpen: boolean;
  leadName: string;
  leadCompany?: string;
  initialLink: string;
  readOnly?: boolean;
  onClose: () => void;
  onSave?: (link: string) => Promise<void>;
}

export default function LeadLinksModal({
  isOpen,
  leadName,
  leadCompany,
  initialLink,
  readOnly = false,
  onClose,
  onSave,
}: LeadLinksModalProps) {
  const [link, setLink] = useState(initialLink);
  const [loading, setLoading] = useState(false);

  // Sync state if initialLink changes while open without cascading renders
  const [prevInitialLink, setPrevInitialLink] = useState(initialLink);
  if (initialLink !== prevInitialLink) {
    setPrevInitialLink(initialLink);
    setLink(initialLink || '');
  }

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly || !onSave) return;
    setLoading(true);
    try {
      await onSave(sanitizeUrlValue(link));
      onClose();
    } finally {
      setLoading(false);
    }
  };

  const cleanLink = sanitizeUrlValue(link);
  const formattedUrl =
    cleanLink.startsWith('http://') || cleanLink.startsWith('https://')
      ? cleanLink
      : cleanLink.length > 0
        ? `https://${cleanLink}`
        : '';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
      <div
        className="w-full max-w-lg rounded-[var(--radius-lg)] border shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between p-4 border-b"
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
              <FontAwesomeIcon icon={faLink} className="w-3.5 h-3.5" />
            </div>
            <div>
              <h3
                style={{
                  fontSize: 'var(--text-sm)',
                  fontWeight: 'var(--font-bold)',
                  color: 'var(--text-primary)',
                }}
              >
                Delivery & Drive Link
              </h3>
              <p
                style={{
                  fontSize: '11px',
                  color: 'var(--text-muted)',
                }}
              >
                {leadName} {leadCompany ? `(${leadCompany})` : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer"
            style={{ color: 'var(--text-muted)' }}
          >
            <FontAwesomeIcon icon={faXmark} className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          <div>
            <label
              className="block text-xs font-semibold mb-1"
              style={{ color: 'var(--text-secondary)' }}
            >
              Google Drive / Frame.io / Video Link
            </label>
            {readOnly ? (
              <div
                className="w-full px-3 py-2 border rounded-[var(--radius-md)] text-xs font-mono select-text"
                style={{
                  backgroundColor: 'var(--bg-app)',
                  borderColor: 'var(--border-subtle)',
                  color: link.trim() ? 'var(--text-primary)' : 'var(--text-muted)',
                }}
              >
                {link.trim() || 'No link provided by editor yet.'}
              </div>
            ) : (
              <input
                type="text"
                value={link}
                onChange={(e) => setLink(e.target.value)}
                placeholder="https://drive.google.com/... or dropbox link"
                className="w-full px-3 py-2 border rounded-[var(--radius-md)] text-xs focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)] transition-all font-mono"
                style={{
                  backgroundColor: 'var(--bg-app)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
                autoFocus
              />
            )}
            <p className="mt-1 text-[11px] text-[var(--text-muted)]">
              {readOnly
                ? 'Only editors can add or update deliverable Drive links.'
                : 'Paste the Google Drive folder, Vimeo review, or deliverable link for review.'}
            </p>
          </div>

          {link.trim() && (
            <div className="p-2.5 rounded-[var(--radius-md)] bg-[var(--bg-app)] border border-[var(--border-subtle)] flex items-center justify-between">
              <span className="text-[11px] text-[var(--text-secondary)] truncate mr-2">
                Preview: <span className="text-[var(--color-primary)] underline">{link}</span>
              </span>
              <a
                href={formattedUrl}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1 text-[11px] font-semibold text-[var(--color-primary)] hover:underline flex-shrink-0"
              >
                <span>Open</span>
                <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="w-2.5 h-2.5" />
              </a>
            </div>
          )}

          {/* Action Footer */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-3 py-1.5 border rounded-[var(--radius-md)] text-xs font-semibold cursor-pointer hover:bg-[var(--bg-surface-hover)] transition-colors"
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
                className="flex items-center gap-1.5 px-4 py-1.5 rounded-[var(--radius-md)] text-xs font-bold text-white cursor-pointer transition-all hover:brightness-110 shadow-sm"
                style={{ backgroundColor: 'var(--color-primary)' }}
              >
                {loading ? (
                  <span>Saving...</span>
                ) : (
                  <>
                    <FontAwesomeIcon icon={faCheck} className="w-3 h-3" />
                    <span>Save Link</span>
                  </>
                )}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
