'use client';

import React, { useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faXmark, faPlus, faTrashCan, faEnvelope, faCheck, faCopy, faTriangleExclamation } from '@fortawesome/free-solid-svg-icons';

interface ManageEmailsModalProps {
  isOpen: boolean;
  leadName: string;
  currentEmail: string;
  onClose: () => void;
  onSave: (emailString: string) => Promise<void>;
}

export default function ManageEmailsModal({
  isOpen,
  leadName,
  currentEmail,
  onClose,
  onSave,
}: ManageEmailsModalProps) {
  // Parse comma or semicolon separated emails
  const initialEmails = currentEmail
    ? currentEmail
        .split(/[,;]/)
        .map((e) => e.trim())
        .filter(Boolean)
    : [];

  const [emails, setEmails] = useState<string[]>(initialEmails.length > 0 ? initialEmails : ['']);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  if (!isOpen) return null;

  const handleEmailChange = (index: number, value: string) => {
    const updated = [...emails];
    updated[index] = value;
    setEmails(updated);
  };

  const handleAddEmailRow = () => {
    setEmails([...emails, '']);
  };

  const handleRemoveEmailRow = (index: number) => {
    const updated = emails.filter((_, i) => i !== index);
    setEmails(updated.length > 0 ? updated : ['']);
  };

  const handleCopy = (text: string, index: number) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 1500);
  };

  // Detect duplicates: find which normalised emails appear more than once
  const normalised = emails.map((e) => e.trim().toLowerCase());
  const seen = new Set<string>();
  const duplicateIndices = new Set<number>();
  normalised.forEach((val) => {
    if (!val) return;
    if (seen.has(val)) {
      normalised.forEach((v, i) => {
        if (v === val) duplicateIndices.add(i);
      });
    }
    seen.add(val);
  });

  const hasDuplicates = duplicateIndices.size > 0;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (hasDuplicates) return;
    setSaving(true);
    try {
      const validEmails = emails.map((e) => e.trim()).filter(Boolean);
      await onSave(validEmails.join(', '));
      onClose();
    } finally {
      setSaving(false);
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
              className="w-7 h-7 rounded-full flex items-center justify-center"
              style={{ backgroundColor: 'var(--color-primary-subtle)', color: 'var(--color-primary)' }}
            >
              <FontAwesomeIcon icon={faEnvelope} className="w-3.5 h-3.5" />
            </div>
            <div>
              <h2 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                Manage Emails
              </h2>
              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                Prospect: {leadName}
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

        {/* Content */}
        <form onSubmit={handleSave} className="p-4 space-y-3">

          {/* Duplicate warning banner */}
          {hasDuplicates && (
            <div
              className="flex items-center gap-2 px-3 py-2 rounded-[var(--radius-md)] text-xs font-medium border animate-in fade-in duration-150"
              style={{
                backgroundColor: 'rgba(239, 68, 68, 0.08)',
                borderColor: 'rgba(239, 68, 68, 0.3)',
                color: '#dc2626',
              }}
            >
              <FontAwesomeIcon icon={faTriangleExclamation} className="w-3 h-3 flex-shrink-0" />
              <span>Duplicate email detected — remove or change highlighted entries before saving.</span>
            </div>
          )}

          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {emails.map((email, idx) => {
              const isDuplicate = duplicateIndices.has(idx);
              return (
                <div key={idx} className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => handleEmailChange(idx, e.target.value)}
                      placeholder="name@company.com"
                      className="w-full text-xs px-3 py-2 border rounded-[var(--radius-md)] focus:outline-none focus:ring-1 transition-all"
                      style={{
                        backgroundColor: isDuplicate ? 'rgba(239, 68, 68, 0.06)' : 'var(--bg-app)',
                        borderColor: isDuplicate ? 'rgba(239, 68, 68, 0.5)' : 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                        boxShadow: isDuplicate ? '0 0 0 2px rgba(239,68,68,0.12)' : undefined,
                      }}
                    />
                    {/* Duplicate badge inside the input row */}
                    {isDuplicate && (
                      <span
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-[9px] font-bold px-1.5 py-0.5 rounded-full pointer-events-none"
                        style={{
                          backgroundColor: 'rgba(239, 68, 68, 0.12)',
                          color: '#dc2626',
                        }}
                      >
                        Duplicate
                      </span>
                    )}
                  </div>

                  {/* Copy single email */}
                  {email && (
                    <button
                      type="button"
                      onClick={() => handleCopy(email, idx)}
                      className="p-2 rounded-[var(--radius-md)] border text-xs cursor-pointer transition-colors"
                      style={{
                        borderColor: 'var(--border-subtle)',
                        backgroundColor: copiedIndex === idx ? 'var(--color-primary-subtle)' : 'var(--bg-surface)',
                        color: copiedIndex === idx ? 'var(--color-primary)' : 'var(--text-secondary)',
                      }}
                      title="Copy this email"
                    >
                      <FontAwesomeIcon icon={copiedIndex === idx ? faCheck : faCopy} className="w-3 h-3" />
                    </button>
                  )}

                  {/* Remove row */}
                  {emails.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveEmailRow(idx)}
                      className="p-2 text-xs text-[var(--text-muted)] hover:text-red-500 hover:bg-red-50 rounded-[var(--radius-md)] cursor-pointer transition-colors"
                      title="Remove email"
                    >
                      <FontAwesomeIcon icon={faTrashCan} className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Add more email row button */}
          <button
            type="button"
            onClick={handleAddEmailRow}
            className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer py-1 px-2 rounded hover:bg-[var(--color-primary-subtle)] transition-colors"
            style={{ color: 'var(--color-primary)' }}
          >
            <FontAwesomeIcon icon={faPlus} className="w-2.5 h-2.5" />
            <span>Add another email</span>
          </button>

          {/* Actions */}
          <div
            className="flex items-center justify-end gap-2 pt-3 border-t mt-4"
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
              disabled={saving || hasDuplicates}
              className="px-4 py-1.5 rounded-[var(--radius-md)] text-xs font-bold cursor-pointer transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
              style={{
                backgroundColor: hasDuplicates ? '#dc2626' : 'var(--color-primary)',
                color: '#ffffff',
              }}
              title={hasDuplicates ? 'Remove duplicate emails before saving' : undefined}
            >
              {saving ? 'Saving...' : hasDuplicates ? 'Duplicates Found' : 'Save Emails'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
