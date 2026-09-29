'use client';

import React, { useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faXmark, faLayerGroup, faPlus } from '@fortawesome/free-solid-svg-icons';
import { LeadSet } from '@/types/crm';

interface CreateSetModalProps {
  isOpen: boolean;
  nextSetNumber: number;
  onClose: () => void;
  onSubmit: (setName: string, creatorName?: string) => Promise<void>;
}

export default function CreateSetModal({
  isOpen,
  nextSetNumber,
  onClose,
  onSubmit,
}: CreateSetModalProps) {
  const [setName, setSetName] = useState('');
  const [creatorName, setCreatorName] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalName = setName.trim() || `Set #${nextSetNumber}`;

    setLoading(true);
    try {
      await onSubmit(finalName, creatorName.trim() || undefined);
      onClose();
    } finally {
      setLoading(false);
    }
  };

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
          <div className="flex items-center gap-2">
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center"
              style={{ backgroundColor: 'var(--color-primary-subtle)', color: 'var(--color-primary)' }}
            >
              <FontAwesomeIcon icon={faLayerGroup} className="w-3.5 h-3.5" />
            </div>
            <div>
              <h2 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                Create New Lead Set
              </h2>
              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                Group your prospect imports and batch campaigns
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-md hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <FontAwesomeIcon icon={faXmark} className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-4 space-y-3">
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
              Set Name
            </label>
            <input
              type="text"
              value={setName}
              onChange={(e) => setSetName(e.target.value)}
              placeholder="e.g. Fintech Founders Batch 1"
              required
              className="w-full text-xs px-3 py-2 border rounded-[var(--radius-md)] focus:outline-none focus:ring-1"
              style={{
                backgroundColor: 'var(--bg-app)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
              Created By
            </label>
            <input
              type="text"
              value={creatorName}
              onChange={(e) => setCreatorName(e.target.value)}
              placeholder="e.g. Alex (Agency Admin)"
              className="w-full text-xs px-3 py-2 border rounded-[var(--radius-md)] focus:outline-none focus:ring-1"
              style={{
                backgroundColor: 'var(--bg-app)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
          </div>

          <div
            className="p-3 border rounded-[var(--radius-md)] text-[11px] space-y-2"
            style={{
              backgroundColor: 'var(--bg-app)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <div className="flex items-center justify-between">
              <span className="text-[var(--text-muted)]">Set Number:</span>
              <span className="font-bold text-[var(--text-primary)]">#{nextSetNumber}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[var(--text-muted)]">Date Created:</span>
              <span className="font-medium text-[var(--text-primary)]">
                {new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
              </span>
            </div>
          </div>

          {/* Actions */}
          <div
            className="flex items-center justify-end gap-2 pt-3 border-t"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 border rounded-[var(--radius-md)] text-xs font-semibold cursor-pointer"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text-secondary)',
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !setName.trim()}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-[var(--radius-md)] text-xs font-bold cursor-pointer transition-all shadow-sm disabled:opacity-50"
              style={{
                backgroundColor: 'var(--color-primary)',
                color: '#ffffff',
              }}
            >
              <FontAwesomeIcon icon={faPlus} className="w-3 h-3" />
              <span>{loading ? 'Creating...' : 'Create Set'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
