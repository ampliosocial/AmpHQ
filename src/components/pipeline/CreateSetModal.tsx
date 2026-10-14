'use client';

import React, { useState, useRef } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faXmark, faLayerGroup, faPlus, faFileCsv, faFileExcel, faUpload, faTrashCan } from '@fortawesome/free-solid-svg-icons';

interface CreateSetModalProps {
  isOpen: boolean;
  nextSetNumber: number;
  creatorName?: string;
  title?: string;
  subtitle?: string;
  hideFileUpload?: boolean;
  submitLabel?: string;
  onClose: () => void;
  onSubmit: (setName: string, creatorName?: string, file?: File) => Promise<void>;
}

export default function CreateSetModal({
  isOpen,
  nextSetNumber,
  creatorName,
  title = 'Create New Lead Set',
  subtitle = 'Group your prospect imports and batch campaigns',
  hideFileUpload = false,
  submitLabel,
  onClose,
  onSubmit,
}: CreateSetModalProps) {
  const [setName, setSetName] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      // If set name is empty, suggest set name from file name
      if (!setName.trim()) {
        const suggestedName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]/g, ' ');
        setSetName(suggestedName.charAt(0).toUpperCase() + suggestedName.slice(1));
      }
    }
  };

  const handleRemoveFile = () => {
    setSelectedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalName = setName.trim() || `Set #${nextSetNumber}`;

    setLoading(true);
    try {
      await onSubmit(finalName, creatorName, selectedFile || undefined);
      setSelectedFile(null);
      setSetName('');
      onClose();
    } finally {
      setLoading(false);
    }
  };

  const isExcel = selectedFile
    ? selectedFile.name.toLowerCase().endsWith('.xlsx') || selectedFile.name.toLowerCase().endsWith('.xls')
    : false;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
      <div
        className="w-full max-w-md rounded-[var(--large-BorderRadius)] border shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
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
              className="w-8 h-8 rounded-[var(--small-BorderRadius)] flex items-center justify-center"
              style={{ backgroundColor: 'var(--color-primary-subtle)', color: 'var(--color-primary)' }}
            >
              <FontAwesomeIcon icon={faLayerGroup} className="w-3.5 h-3.5" />
            </div>
            <div>
              <h2 className="heading-bold-16" style={{ color: 'var(--text-primary)' }}>
                {title}
              </h2>
              <p className="font-regular-12" style={{ color: 'var(--text-muted)' }}>
                {subtitle}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-[var(--extra-small-BorderRadius)] hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <FontAwesomeIcon icon={faXmark} className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-4 space-y-3">
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
              Set Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={setName}
              onChange={(e) => setSetName(e.target.value)}
              placeholder="e.g. Q3 Outreach Batch"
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
              Creator
            </label>
            <div
              className="w-full text-xs px-3 py-2 border rounded-[var(--radius-md)] flex items-center justify-between opacity-85"
              style={{
                backgroundColor: 'var(--bg-app)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <span className="font-medium">{creatorName || 'Current Account'}</span>
              <span className="text-[10px] text-[var(--text-muted)] font-mono">(Account)</span>
            </div>
          </div>

          {/* Import Leads into this Set */}
          {!hideFileUpload && (
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                Import Leads (Optional CSV or Excel .xlsx)
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv, .xlsx, .xls, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel"
                onChange={handleFileChange}
                className="hidden"
                id="set-modal-file-upload"
              />
              {!selectedFile ? (
                <label
                  htmlFor="set-modal-file-upload"
                  className="flex items-center justify-center gap-2 w-full p-2.5 border border-dashed rounded-[var(--radius-md)] text-xs font-medium cursor-pointer transition-all hover:border-[var(--color-primary)] hover:bg-[var(--color-primary-subtle)]/20"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-app)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <FontAwesomeIcon icon={faUpload} className="w-3 h-3 text-[var(--color-primary)]" />
                  <span>Choose a CSV or Excel (.xlsx) file to import</span>
                </label>
              ) : (
                <div
                  className="flex items-center justify-between p-2 px-3 border rounded-[var(--radius-md)] text-xs"
                  style={{
                    backgroundColor: 'var(--bg-app)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-center gap-2 truncate min-w-0">
                    <FontAwesomeIcon
                      icon={isExcel ? faFileExcel : faFileCsv}
                      className={`w-3.5 h-3.5 flex-shrink-0 ${isExcel ? 'text-emerald-500' : 'text-sky-500'}`}
                    />
                    <span className="truncate font-medium" style={{ color: 'var(--text-primary)' }}>
                      {selectedFile.name}
                    </span>
                    <span className="text-[10px] text-[var(--text-muted)] flex-shrink-0">
                      ({(selectedFile.size / 1024).toFixed(1)} KB)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleRemoveFile}
                    className="p-1 text-[var(--text-muted)] hover:text-red-500 rounded cursor-pointer"
                    title="Remove file"
                  >
                    <FontAwesomeIcon icon={faTrashCan} className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>
          )}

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
              className="huly-btn size-sm surface-control px-3.5 rounded-[var(--small-BorderRadius)] font-medium-12 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !setName.trim()}
              className="huly-btn size-sm btn-primary flex items-center gap-1.5 px-4 rounded-[var(--small-BorderRadius)] font-medium-12 cursor-pointer transition-all disabled:opacity-50"
            >
              <FontAwesomeIcon icon={faPlus} className="w-3 h-3" />
              <span>
                {loading
                  ? 'Saving...'
                  : submitLabel
                  ? submitLabel
                  : selectedFile
                  ? 'Create & Import'
                  : 'Create Set'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
