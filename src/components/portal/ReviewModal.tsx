'use client';

import React, { useState } from 'react';
import { ClientReviewItem, ClientReviewDeliverableLink } from '@/types/portal';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faXmark, faCheck, faPlus, faTrash, faGripVertical } from '@fortawesome/free-solid-svg-icons';

interface ReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: Partial<ClientReviewItem>) => Promise<void>;
  initialReview?: ClientReviewItem | null;
}

const DELIVERABLE_TYPES = [
  { value: 'podcast', label: 'Podcast' },
  { value: 'long_form', label: 'Long Form' },
  { value: 'short_form', label: 'Short Form' },
  { value: 'thumbnail', label: 'Thumbnail' },
];

export default function ReviewModal({
  isOpen,
  onClose,
  onSave,
  initialReview,
}: ReviewModalProps) {
  const [title, setTitle] = useState(initialReview?.title || '');

  // Initialize links list from initialReview deliverableLinks or existing videoUrl/thumbnailUrl
  const [links, setLinks] = useState<ClientReviewDeliverableLink[]>(() => {
    if (initialReview?.deliverableLinks && initialReview.deliverableLinks.length > 0) {
      return initialReview.deliverableLinks;
    }
    const initialList: ClientReviewDeliverableLink[] = [];
    if (initialReview?.videoUrl) {
      initialList.push({
        id: `link-init-1`,
        type: 'long_form',
        url: initialReview.videoUrl,
      });
    }
    if (initialReview?.thumbnailUrl) {
      initialList.push({
        id: `link-init-2`,
        type: 'thumbnail',
        url: initialReview.thumbnailUrl,
      });
    }
    if (initialList.length === 0) {
      initialList.push({
        id: `link-${Date.now()}`,
        type: 'podcast',
        url: '',
      });
    }
    return initialList;
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleAddLink = () => {
    setLinks((prev) => [
      ...prev,
      {
        id: `link-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: 'podcast',
        url: '',
      },
    ]);
  };

  const handleRemoveLink = (id: string) => {
    setLinks((prev) => (prev.length > 1 ? prev.filter((item) => item.id !== id) : prev));
  };

  const handleUpdateLink = (id: string, field: 'type' | 'url', value: string) => {
    setLinks((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  };

  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);

  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (draggedIndex === null || draggedIndex === index) return;

    setLinks((prev) => {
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
      setError('Title is required');
      return;
    }

    try {
      setIsSubmitting(true);
      setError('');

      // Cleaned valid links
      const cleanedLinks = links.map((l) => ({ ...l, url: l.url.trim() }));

      // Find first video/audio/thumbnail url if available for backwards compatibility
      const firstVideoLink = cleanedLinks.find(
        (l) => l.type === 'long_form' || l.type === 'short_form' || l.type === 'podcast'
      )?.url || cleanedLinks[0]?.url || '';

      const firstThumbLink = cleanedLinks.find((l) => l.type === 'thumbnail')?.url || '';

      const firstType = cleanedLinks[0]?.type || 'podcast';
      const formattedType =
        firstType === 'podcast'
          ? 'Podcast'
          : firstType === 'long_form'
          ? 'Long Form'
          : firstType === 'short_form'
          ? 'Short Form'
          : 'Thumbnail';

      await onSave({
        id: initialReview?.id,
        title: title.trim(),
        project: initialReview?.project || formattedType,
        version: initialReview?.version || 'v1.0',
        duration: initialReview?.duration || '',
        status: initialReview?.status || 'pending_review',
        videoUrl: firstVideoLink,
        thumbnailUrl: firstThumbLink,
        deliverableLinks: cleanedLinks,
      });

      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save review item');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div
        className="w-full max-w-lg rounded-2xl border p-6 shadow-2xl relative animate-in fade-in zoom-in-95 duration-200"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-[var(--border-subtle)]">
          <h3 className="text-base font-bold text-[var(--text-primary)]">
            {initialReview ? 'Edit Review Cut' : 'Add Data for Review'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            <FontAwesomeIcon icon={faXmark} className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="mt-4 p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Title */}
          <div>
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
              Title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Enter title"
              className="w-full h-9 px-3 rounded-lg text-xs bg-[var(--bg-app)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--color-primary)]"
            />
          </div>

          {/* Dynamic Deliverables / URLs Section */}
          <div className="space-y-2.5 pt-1">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                Deliverables & URLs
              </label>
              <button
                type="button"
                onClick={handleAddLink}
                className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary)]/90 transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <FontAwesomeIcon icon={faPlus} className="w-2.5 h-2.5" />
                <span>Add</span>
              </button>
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto pr-0.5">
              {links.map((link, idx) => {
                const isDragging = draggedIndex === idx;

                return (
                  <div
                    key={link.id}
                    draggable
                    onDragStart={(e) => handleDragStart(e, idx)}
                    onDragOver={(e) => handleDragOver(e, idx)}
                    onDragEnd={handleDragEnd}
                    className={`flex items-center gap-2 p-1.5 rounded-xl border transition-all ${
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
                      <FontAwesomeIcon icon={faGripVertical} className="w-3 h-3" />
                    </div>

                    {/* Left: Type Dropdown */}
                    <select
                      value={link.type}
                      onChange={(e) => handleUpdateLink(link.id, 'type', e.target.value)}
                      className="h-8.5 w-32 px-2.5 rounded-lg text-xs bg-[var(--bg-app)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--color-primary)] cursor-pointer shrink-0 font-medium"
                    >
                      {DELIVERABLE_TYPES.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </select>

                    {/* Right: URL Box */}
                    <input
                      type="url"
                      value={link.url}
                      onChange={(e) => handleUpdateLink(link.id, 'url', e.target.value)}
                      placeholder="Enter URL"
                      className="flex-1 h-8.5 px-3 rounded-lg text-xs bg-[var(--bg-app)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--color-primary)] min-w-0"
                    />

                    {/* Remove Row Button */}
                    {links.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveLink(link.id)}
                        className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer shrink-0"
                        title="Remove field"
                      >
                        <FontAwesomeIcon icon={faTrash} className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2 pt-4 border-t border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-lg text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 rounded-lg text-xs font-bold bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary)]/90 transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <FontAwesomeIcon icon={faCheck} className="w-3.5 h-3.5" />
              <span>{isSubmitting ? 'Saving...' : initialReview ? 'Update Cut' : 'Add Review Item'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
