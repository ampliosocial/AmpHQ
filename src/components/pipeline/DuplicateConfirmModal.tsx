'use client';

import React from 'react';
import { Guest } from '@/types/crm';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faTriangleExclamation, faXmark } from '@fortawesome/free-solid-svg-icons';

interface DuplicateConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  duplicates: (Partial<Guest> & { matchedReason?: string })[];
  totalLeadsCount?: number;
  onConfirmYes: () => void;
  onConfirmNo: () => void;
  onCancel?: () => void;
}

export default function DuplicateConfirmModal({
  isOpen,
  onClose,
  duplicates,
  totalLeadsCount,
  onConfirmYes,
  onConfirmNo,
  onCancel,
}: DuplicateConfirmModalProps) {
  if (!isOpen) return null;

  const handleCancel = () => {
    if (onCancel) onCancel();
    onClose();
  };

  const handleSkip = () => {
    onConfirmNo();
    onClose();
  };

  const handleAddAll = () => {
    onConfirmYes();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="w-full max-w-xl rounded-[var(--radius-xl)] border shadow-2xl overflow-hidden flex flex-col max-h-[85vh] animate-in zoom-in-95 duration-150"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between p-4 pb-3 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 rounded-full flex items-center justify-center flex-none"
              style={{
                backgroundColor: 'rgba(245, 158, 11, 0.12)',
                color: '#f59e0b',
              }}
            >
              <FontAwesomeIcon icon={faTriangleExclamation} className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                Duplicate Leads Detected
              </h3>
              <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                Found {duplicates.length} duplicate{duplicates.length === 1 ? '' : 's'}
                {totalLeadsCount ? ` out of ${totalLeadsCount} rows in the file` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCancel}
            className="p-1 rounded-[var(--radius-sm)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer"
            title="Cancel and close"
          >
            <FontAwesomeIcon icon={faXmark} className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Modal Body & Duplicate List */}
        <div className="p-4 space-y-3 overflow-y-auto flex-1 min-h-0">
          <div className="p-2.5 rounded-[var(--radius-md)] bg-amber-500/10 border border-amber-500/20 text-xs text-amber-600 dark:text-amber-400">
            Choose whether to <strong>skip</strong> these duplicate entries (importing only new leads) or <strong>add everything anyway</strong>.
          </div>

          <div
            className="border rounded-[var(--radius-md)] overflow-hidden divide-y divide-[var(--border-subtle)]"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-app)',
            }}
          >
            <div className="px-3 py-1.5 bg-[var(--bg-surface-hover)] text-[10px] font-bold text-[var(--text-muted)] flex justify-between">
              <span>DUPLICATE ROW ({duplicates.length})</span>
              <span>MATCH REASON</span>
            </div>
            <div className="max-h-56 overflow-y-auto divide-y divide-[var(--border-subtle)]">
              {duplicates.map((lead, idx) => (
                <div key={idx} className="p-2.5 px-3 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-[var(--text-primary)] truncate">
                      {lead.company || lead.name || 'Unnamed Lead'}
                    </p>
                    {lead.name && lead.name !== lead.company && (
                      <p className="text-[10px] text-[var(--text-muted)] truncate">
                        Contact: {lead.name}
                      </p>
                    )}
                  </div>
                  <div className="text-[10px] text-[var(--text-secondary)] text-right truncate max-w-[240px]">
                    {lead.matchedReason ? (
                      <span className="font-medium text-amber-500 block truncate" title={lead.matchedReason}>
                        {lead.matchedReason}
                      </span>
                    ) : lead.youtube ? (
                      <span className="truncate block font-mono">{lead.youtube}</span>
                    ) : lead.email ? (
                      <span className="truncate block font-mono">{lead.email}</span>
                    ) : lead.website ? (
                      <span className="truncate block font-mono">{lead.website}</span>
                    ) : lead.linkedin ? (
                      <span className="truncate block font-mono">{lead.linkedin}</span>
                    ) : (
                      <span className="italic text-[var(--text-muted)]">Duplicate entry</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Modal Actions */}
        <div
          className="flex items-center justify-between p-3.5 border-t bg-[var(--bg-app)]"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <button
            type="button"
            onClick={handleCancel}
            className="px-3 py-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
          >
            Cancel
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSkip}
              className="px-4 py-1.5 border rounded-[var(--radius-md)] text-xs font-semibold cursor-pointer transition-colors bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-primary)] border-[var(--border-subtle)]"
              title="Skip duplicate entries and import only unique leads"
            >
              Skip Duplicates
            </button>
            <button
              type="button"
              onClick={handleAddAll}
              className="px-4 py-1.5 rounded-[var(--radius-md)] text-xs font-bold cursor-pointer transition-all shadow-sm bg-[var(--color-primary)] text-white hover:brightness-110"
              title="Import all entries including duplicates"
            >
              Add All ({duplicates.length} Duplicates)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
