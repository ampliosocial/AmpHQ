'use client';

import React from 'react';
import { Guest } from '@/types/crm';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faTriangleExclamation, faXmark } from '@fortawesome/free-solid-svg-icons';

interface DuplicateConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  duplicates: Partial<Guest>[];
  onConfirmYes: () => void;
  onConfirmNo: () => void;
}

export default function DuplicateConfirmModal({
  isOpen,
  onClose,
  duplicates,
  onConfirmYes,
  onConfirmNo,
}: DuplicateConfirmModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="w-full max-w-lg rounded-[var(--radius-xl)] border shadow-2xl overflow-hidden flex flex-col max-h-[85vh] animate-in zoom-in-95 duration-150"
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
                {duplicates.length} item{duplicates.length === 1 ? '' : 's'} already exist in the pipeline database
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-[var(--radius-sm)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer"
          >
            <FontAwesomeIcon icon={faXmark} className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Modal Body & Duplicate List */}
        <div className="p-4 space-y-3 overflow-y-auto flex-1 min-h-0">
          <p className="text-xs font-semibold text-[var(--text-primary)]">
            These leads already exist in your agency database (Lead Pipeline or YT Sorting). Do you want to import them again?
          </p>

          <div
            className="border rounded-[var(--radius-md)] overflow-hidden divide-y divide-[var(--border-subtle)]"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-app)',
            }}
          >
            <div className="px-3 py-1.5 bg-[var(--bg-surface-hover)] text-[10px] font-bold text-[var(--text-muted)] flex justify-between">
              <span>DUPLICATE ENTRIES ({duplicates.length})</span>
              <span>MATCHED DATA</span>
            </div>
            <div className="max-h-52 overflow-y-auto divide-y divide-[var(--border-subtle)]">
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
                  <div className="text-[10px] text-[var(--text-secondary)] text-right truncate max-w-[200px]">
                    {lead.youtube ? (
                      <span className="truncate block font-mono">{lead.youtube}</span>
                    ) : lead.website ? (
                      <span className="truncate block font-mono">{lead.website}</span>
                    ) : lead.linkedin ? (
                      <span className="truncate block font-mono">{lead.linkedin}</span>
                    ) : (
                      <span className="italic text-[var(--text-muted)]">Matching identifier</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Modal Actions */}
        <div
          className="flex items-center justify-between p-4 pt-3 border-t bg-[var(--bg-app)]"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="text-[11px] text-[var(--text-muted)]">
            <span>Non-duplicates will always be imported.</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onConfirmNo();
                onClose();
              }}
              className="px-4 py-1.5 border rounded-[var(--radius-md)] text-xs font-semibold cursor-pointer transition-colors bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-primary)] border-[var(--border-subtle)]"
            >
              No (Skip Duplicates)
            </button>
            <button
              type="button"
              onClick={() => {
                onConfirmYes();
                onClose();
              }}
              className="px-4 py-1.5 rounded-[var(--radius-md)] text-xs font-bold cursor-pointer transition-all shadow-sm bg-[var(--color-primary)] text-white hover:brightness-110"
            >
              Yes (Import Duplicates)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
