'use client';

import React, { useState } from 'react';
import { ClientFileItem } from '@/types/portal';
import {
  SFIcon,
  sfXmark,
  sfPlus,
  sfDocOnDoc,
  sfLine3Horizontal,
  sfTrash,
  sfCheckmark,
} from '@/components/icons';

interface DeliverableEntry {
  id: string;
  category: string;
  name: string;
  url: string;
  fileType: ClientFileItem['fileType'];
  size: string;
}

interface FileModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: Partial<ClientFileItem> | Partial<ClientFileItem>[]) => Promise<void>;
  initialFile?: ClientFileItem | null;
}

const CATEGORY_OPTIONS = [
  { value: 'Podcast', label: 'Podcast' },
  { value: 'Long Form', label: 'Long Form' },
  { value: 'Short Form', label: 'Short Form' },
  { value: 'Thumbnail', label: 'Thumbnail' },
  { value: 'Brand Assets', label: 'Brand Assets' },
  { value: 'General', label: 'General' },
];

const FILE_TYPE_OPTIONS: { value: ClientFileItem['fileType']; label: string }[] = [
  { value: 'video', label: 'Video' },
  { value: 'image', label: 'Image' },
  { value: 'archive', label: 'Archive' },
  { value: 'doc', label: 'Document' },
  { value: 'pdf', label: 'PDF' },
  { value: 'audio', label: 'Audio' },
];

export default function FileModal({
  isOpen,
  onClose,
  onSave,
  initialFile,
}: FileModalProps) {
  // Title / Batch label
  const [title, setTitle] = useState(
    initialFile ? initialFile.name.replace(/\.[^/.]+$/, '').replace(/_/g, ' ') : ''
  );
  const [uploadedBy, setUploadedBy] = useState(initialFile?.uploadedBy || 'Production Team');

  // Dynamic deliverables / URL fields with drag-and-drop reordering
  const [deliverables, setDeliverables] = useState<DeliverableEntry[]>(() => {
    if (initialFile) {
      if (initialFile.deliverables && initialFile.deliverables.length > 0) {
        return initialFile.deliverables.map((d) => ({
          id: d.id,
          category: d.type || initialFile.category || 'Long Form',
          name: d.name || '',
          url: d.url || '',
          fileType:
            (d as unknown as { fileType?: ClientFileItem['fileType'] }).fileType ||
            (d.type === 'Thumbnail' ? 'image' : d.type === 'Podcast' ? 'audio' : 'video'),
          size: '',
        }));
      }
      return [
        {
          id: `del-init-${initialFile.id}`,
          category: initialFile.category || 'Long Form',
          name: initialFile.name || '',
          url: initialFile.fileUrl || initialFile.downloadUrl || '',
          fileType: initialFile.fileType || 'video',
          size: '',
        },
      ];
    }
    return [
      {
        id: `del-${Date.now()}-1`,
        category: 'Podcast',
        name: '',
        url: '',
        fileType: 'video',
        size: '',
      },
    ];
  });

  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleAddDeliverable = () => {
    setDeliverables((prev) => [
      ...prev,
      {
        id: `del-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        category: prev[prev.length - 1]?.category || 'Long Form',
        name: '',
        url: '',
        fileType: prev[prev.length - 1]?.fileType || 'video',
        size: '100 MB',
      },
    ]);
  };

  const handleRemoveDeliverable = (id: string) => {
    setDeliverables((prev) => (prev.length > 1 ? prev.filter((item) => item.id !== id) : prev));
  };

  const handleUpdateDeliverable = (
    id: string,
    field: keyof DeliverableEntry,
    value: string
  ) => {
    setDeliverables((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;

        const updated = { ...item, [field]: value };
        // Auto-detect file type if category changed
        if (field === 'category') {
          if (value === 'Thumbnail') updated.fileType = 'image';
          else if (value === 'Brand Assets') updated.fileType = 'archive';
          else if (value === 'Podcast' && updated.fileType === 'image') updated.fileType = 'audio';
          else if ((value === 'Long Form' || value === 'Short Form') && updated.fileType === 'image') updated.fileType = 'video';
        }
        return updated;
      })
    );
  };

  // Drag and Drop handlers
  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (draggedIndex === null || draggedIndex === index) return;

    setDeliverables((prev) => {
      const updated = [...prev];
      const [draggedItem] = updated.splice(draggedIndex, 1);
      updated.splice(index, 0, draggedItem);
      return updated;
    });
    setDraggedIndex(index);
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Title / Package name is required');
      return;
    }

    try {
      setIsSubmitting(true);
      setError('');

      const baseTitle = title.trim();
      const cleanedDeliverables = deliverables.map((del, idx) => ({
        id: del.id || `del-${Date.now()}-${idx}`,
        type: del.category,
        fileType: del.fileType,
        name: del.name.trim() || `${del.category}`,
        url: del.url.trim(),
      }));

      // Primary file properties for backwards compatibility
      const firstDel = deliverables[0] || {
        category: 'Long Form',
        fileType: 'video',
        url: '',
      };

      const primaryCategory = deliverables.length === 1
        ? firstDel.category
        : (deliverables.find((d) => d.category !== 'Thumbnail')?.category || firstDel.category);

      const primaryUrl = deliverables.find((d) => d.url.trim())?.url.trim() || firstDel.url.trim();

      const singleFilePayload: Partial<ClientFileItem> = {
        id: initialFile?.id,
        name: baseTitle,
        category: primaryCategory,
        fileType: firstDel.fileType,
        size: `${deliverables.length} ${deliverables.length === 1 ? 'file' : 'files'}`,
        fileUrl: primaryUrl,
        downloadUrl: primaryUrl,
        uploadedBy: uploadedBy.trim() || 'Production Team',
        updatedAt: new Date().toLocaleDateString(),
        deliverables: cleanedDeliverables,
      };

      await onSave(singleFilePayload);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save deliverables');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="amp-modal-scrim fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div
        className="amp-modal w-full max-w-2xl rounded-2xl border p-6 shadow-2xl relative animate-in fade-in zoom-in-95 duration-200"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {/* Header */}
        <div className="amp-modal-head flex items-center justify-between pb-4 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[var(--color-primary)]/10 text-[var(--color-primary)] flex items-center justify-center border border-[var(--color-primary)]/20">
              <SFIcon icon={initialFile ? sfDocOnDoc : sfPlus} className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                {initialFile ? 'Edit Deliverable' : 'Add Deliverables & Deliverable URLs'}
              </h3>
              <p className="text-[11px] text-[var(--text-muted)]">
                Drag to reorder deliverables and deliverable fields into client portal
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            <SFIcon icon={sfXmark} className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="mt-4 p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Main Title / Package and Uploader */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                Deliverable Title / Project *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Episode 104 - Complete Master Deliverables"
                className="w-full h-9 px-3 rounded-xl text-xs bg-[var(--bg-app)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--color-primary)] font-medium"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                Uploaded By
              </label>
              <input
                type="text"
                value={uploadedBy}
                onChange={(e) => setUploadedBy(e.target.value)}
                placeholder="Production Team"
                className="w-full h-9 px-3 rounded-xl text-xs bg-[var(--bg-app)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--color-primary)] font-medium"
              />
            </div>
          </div>

          {/* Dynamic Deliverables / URLs Section with Drag Functionality (Identical to Review Approval Modal) */}
          <div className="space-y-2.5 pt-1">
            <div className="flex items-center justify-between">
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                  Deliverables & URLs
                </label>
                <p className="text-[10px] text-[var(--text-muted)]">
                  Add multiple fields and drag to reorder deliverables
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddDeliverable}
                className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary)]/90 transition-all flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-[0.98]"
              >
                <SFIcon icon={sfPlus} className="w-2.5 h-2.5" />
                <span>Add</span>
              </button>
            </div>

            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {deliverables.map((del, idx) => {
                const isDragging = draggedIndex === idx;

                return (
                  <div
                    key={del.id}
                    draggable
                    onDragStart={(e) => handleDragStart(e, idx)}
                    onDragOver={(e) => handleDragOver(e, idx)}
                    onDragEnd={handleDragEnd}
                    className={`flex items-center gap-2 p-2 rounded-xl border transition-all ${
                      isDragging
                        ? 'opacity-40 border-[var(--color-primary)] bg-[var(--color-primary)]/10 scale-[0.99]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-subtle)]/80'
                    }`}
                  >
                    {/* Drag Handle */}
                    <div
                      className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-grab active:cursor-grabbing flex items-center justify-center shrink-0"
                      title="Drag to reorder"
                    >
                      <SFIcon icon={sfLine3Horizontal} className="w-3.5 h-3.5" />
                    </div>

                    {/* Left: Category Dropdown */}
                    <select
                      value={del.category}
                      onChange={(e) => handleUpdateDeliverable(del.id, 'category', e.target.value)}
                      className="h-8.5 w-28 px-2 rounded-lg text-xs bg-[var(--bg-app)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--color-primary)] cursor-pointer shrink-0 font-medium"
                      title="Service Category"
                    >
                      {CATEGORY_OPTIONS.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </select>

                    {/* Type Dropdown */}
                    <select
                      value={del.fileType}
                      onChange={(e) => handleUpdateDeliverable(del.id, 'fileType', e.target.value)}
                      className="h-8.5 w-24 px-2 rounded-lg text-xs bg-[var(--bg-app)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--color-primary)] cursor-pointer shrink-0 font-medium"
                      title="File Type"
                    >
                      {FILE_TYPE_OPTIONS.map((ft) => (
                        <option key={ft.value} value={ft.value}>
                          {ft.label}
                        </option>
                      ))}
                    </select>

                    {/* Middle: File/Asset Name (optional or customized) */}
                    <input
                      type="text"
                      value={del.name}
                      onChange={(e) => handleUpdateDeliverable(del.id, 'name', e.target.value)}
                      placeholder={title.trim() ? `${title.trim()} (${del.category})` : 'File Name (optional)'}
                      className="w-36 h-8.5 px-2.5 rounded-lg text-xs bg-[var(--bg-app)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--color-primary)] shrink-0 font-medium truncate"
                    />

                    {/* Right: URL Box */}
                    <input
                      type="url"
                      value={del.url}
                      onChange={(e) => handleUpdateDeliverable(del.id, 'url', e.target.value)}
                      placeholder="Enter deliverable URL or cloud link"
                      className="flex-1 h-8.5 px-3 rounded-lg text-xs bg-[var(--bg-app)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--color-primary)] min-w-0 font-mono text-[11px]"
                    />

                    {/* Remove Row Button */}
                    {deliverables.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveDeliverable(del.id)}
                        className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer shrink-0"
                        title="Remove field"
                      >
                        <SFIcon icon={sfTrash} className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Action Footer */}
          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] transition-colors cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary)]/90 transition-all flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-50"
            >
              {isSubmitting ? (
                <span>Saving...</span>
              ) : (
                <>
                  <SFIcon icon={sfCheckmark} className="w-3.5 h-3.5" />
                  <span>
                    {initialFile
                      ? 'Update Deliverable'
                      : deliverables.length > 1
                      ? `Add ${deliverables.length} Deliverables`
                      : 'Add Deliverable'}
                  </span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
