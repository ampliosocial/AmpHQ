'use client';

import React, { useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faXmark,
  faLayerGroup,
  faPen,
  faCalendarDay,
  faUser,
  faHashtag,
  faUsers,
  faTrashCan,
  faCheck,
} from '@fortawesome/free-solid-svg-icons';
import { LeadSet } from '@/types/crm';

interface SetDetailsModalProps {
  isOpen: boolean;
  set: LeadSet | null;
  leadCount: number;
  isOwner?: boolean;
  onClose: () => void;
  onUpdate: (setId: string, updates: { setName?: string; creatorName?: string }) => Promise<void>;
  onDelete: (setId: string) => Promise<void>;
}

export default function SetDetailsModal({
  isOpen,
  set,
  leadCount,
  isOwner = true,
  onClose,
  onUpdate,
  onDelete,
}: SetDetailsModalProps) {
  const [setName, setSetName] = useState(set ? (set.set_name || `Set #${set.set_number}`) : '');
  const [creatorName, setCreatorName] = useState(set ? (set.creator_name || '') : '');
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(false);

  // Sync state if set prop changes
  const [prevSet, setPrevSet] = useState<LeadSet | null>(set);
  if (set !== prevSet) {
    setPrevSet(set);
    if (set) {
      setSetName(set.set_name || `Set #${set.set_number}`);
      setCreatorName(set.creator_name || '');
      setIsEditing(false);
    }
  }

  if (!isOpen || !set) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!setName.trim()) return;

    setLoading(true);
    try {
      await onUpdate(set.id, {
        setName: setName.trim(),
        creatorName: creatorName.trim() || undefined,
      });
      setIsEditing(false);
    } finally {
      setLoading(false);
    }
  };

  const formattedCreatedDate = set.created_at
    ? new Date(set.created_at).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : 'Unknown';

  const formattedUpdatedDate = set.updated_at
    ? new Date(set.updated_at).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
      <div
        className="w-full max-w-md rounded-[var(--radius-lg)] border shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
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
              style={{ backgroundColor: 'var(--color-primary-subtle)', color: 'var(--color-primary)' }}
            >
              <FontAwesomeIcon icon={faLayerGroup} className="w-3.5 h-3.5" />
            </div>
            <div>
              <h2 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                Set Details & Settings
              </h2>
              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                View metadata and manage this lead group
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <FontAwesomeIcon icon={faXmark} className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Body Content */}
        <form onSubmit={handleSave} className="p-4 space-y-3.5">
          {!isOwner && (
            <div
              className="p-2.5 rounded-[var(--radius-md)] border text-[11px] flex items-center gap-2"
              style={{
                backgroundColor: 'rgba(245, 158, 11, 0.08)',
                borderColor: 'rgba(245, 158, 11, 0.3)',
                color: '#d97706',
              }}
            >
              <span>🔒 <strong>View-Only:</strong> This set was created by {set.creator_name || 'another user'}. Only the creator can rename or delete this set.</span>
            </div>
          )}

          {/* Set Name (Editable or Readonly) */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                Set Name
              </label>
              {isOwner && !isEditing && (
                <button
                  type="button"
                  onClick={() => setIsEditing(true)}
                  className="text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                  style={{ color: 'var(--color-primary)' }}
                >
                  <FontAwesomeIcon icon={faPen} className="w-2.5 h-2.5" />
                  <span>Rename</span>
                </button>
              )}
            </div>

            {isEditing && isOwner ? (
              <input
                type="text"
                value={setName}
                onChange={(e) => setSetName(e.target.value)}
                required
                className="w-full text-xs px-3 py-2 border rounded-[var(--radius-md)] focus:outline-none focus:ring-1"
                style={{
                  backgroundColor: 'var(--bg-app)',
                  borderColor: 'var(--color-primary)',
                  color: 'var(--text-primary)',
                }}
              />
            ) : (
              <div
                className="p-2.5 border rounded-[var(--radius-md)] text-xs font-bold"
                style={{
                  backgroundColor: 'var(--bg-app)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                {set.set_name || `Set #${set.set_number}`}
              </div>
            )}
          </div>

          {/* Creator Name (Editable or Readonly) */}
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
              Created By
            </label>
            {isEditing && isOwner ? (
              <input
                type="text"
                value={creatorName}
                onChange={(e) => setCreatorName(e.target.value)}
                placeholder="Enter creator name"
                className="w-full text-xs px-3 py-2 border rounded-[var(--radius-md)] focus:outline-none focus:ring-1"
                style={{
                  backgroundColor: 'var(--bg-app)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
            ) : (
              <div
                className="p-2.5 border rounded-[var(--radius-md)] text-xs flex items-center gap-2"
                style={{
                  backgroundColor: 'var(--bg-app)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <FontAwesomeIcon icon={faUser} className="w-3 h-3 text-[var(--text-muted)]" />
                <span className="font-medium text-[var(--text-primary)]">
                  {set.creator_name || 'Admin / Unspecified'}
                </span>
              </div>
            )}
          </div>

          {/* Metadata Grid */}
          <div
            className="p-3 border rounded-[var(--radius-md)] text-[11px] space-y-2.5"
            style={{
              backgroundColor: 'var(--bg-app)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[var(--text-muted)]">
                <FontAwesomeIcon icon={faHashtag} className="w-3 h-3" />
                <span>Set Number</span>
              </span>
              <span className="font-bold text-[var(--text-primary)]">#{set.set_number}</span>
            </div>

            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[var(--text-muted)]">
                <FontAwesomeIcon icon={faUsers} className="w-3 h-3" />
                <span>Total Leads</span>
              </span>
              <span className="font-bold px-2 py-0.5 rounded bg-[var(--color-primary-subtle)] text-[var(--color-primary)]">
                {leadCount} Leads
              </span>
            </div>

            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[var(--text-muted)]">
                <FontAwesomeIcon icon={faCalendarDay} className="w-3 h-3" />
                <span>Date Created</span>
              </span>
              <span className="font-medium text-[var(--text-primary)]">{formattedCreatedDate}</span>
            </div>

            {formattedUpdatedDate && (
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[var(--text-muted)]">
                  <FontAwesomeIcon icon={faCalendarDay} className="w-3 h-3" />
                  <span>Last Modified</span>
                </span>
                <span className="font-medium text-[var(--text-primary)]">{formattedUpdatedDate}</span>
              </div>
            )}
          </div>

          {/* Bottom Action Footer */}
          <div
            className="flex items-center justify-between pt-3 border-t"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            {isOwner ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onDelete(set.id);
                }}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-[var(--radius-md)] text-xs font-semibold cursor-pointer transition-colors border hover:bg-[var(--bg-surface-hover)]"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                  backgroundColor: 'var(--bg-app)',
                }}
              >
                <FontAwesomeIcon icon={faTrashCan} style={{ width: '12px', height: '12px' }} />
                <span>Delete Set</span>
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              {isEditing && isOwner ? (
                <>
                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
                    className="px-3 py-1.5 border rounded-[var(--radius-md)] text-xs font-semibold cursor-pointer hover:bg-[var(--bg-surface-hover)]"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-[var(--radius-md)] text-xs font-semibold text-white cursor-pointer hover:opacity-90 disabled:opacity-50"
                    style={{ backgroundColor: 'var(--color-primary)' }}
                  >
                    <FontAwesomeIcon icon={faCheck} className="w-3 h-3" />
                    <span>{loading ? 'Saving...' : 'Save Changes'}</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-1.5 border rounded-[var(--radius-md)] text-xs font-semibold cursor-pointer hover:bg-[var(--bg-surface-hover)]"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  Close
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
