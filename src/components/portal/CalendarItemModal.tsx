'use client';

import React, { useState } from 'react';
import { ClientContentCalendarItem, ClientFileItem } from '@/types/portal';
import {
  SFIcon,
  sfXmark,
  sfCheckmark,
} from '@/components/icons';

interface CalendarItemModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: Partial<ClientContentCalendarItem>) => Promise<void>;
  initialItem?: ClientContentCalendarItem | null;
  defaultDate?: string;
  defaultTime?: string;
  availableFiles?: ClientFileItem[];
}

/** YYYY-MM-DD in the viewer's own time zone (toISOString would give the UTC date). */
function localDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** 12:00 by default; for today, the next full hour so the form is never in the past. */
function suggestedTime(dateKey: string): string {
  const now = new Date();
  if (dateKey !== localDateKey(now)) return '12:00';
  const next = Math.min(now.getHours() + 1, 23);
  return `${String(next).padStart(2, '0')}:${next === 23 && now.getHours() >= 23 ? '59' : '00'}`;
}

function CalendarItemForm({
  onClose,
  onSave,
  initialItem,
  defaultDate,
  defaultTime,
  availableFiles = [],
}: Omit<CalendarItemModalProps, 'isOpen'>) {
  const [title, setTitle] = useState(initialItem?.title || '');
  const [publishDate, setPublishDate] = useState(
    initialItem?.publishDate || defaultDate || localDateKey(new Date())
  );
  const [publishTime, setPublishTime] = useState(
    initialItem?.publishTime || defaultTime || suggestedTime(initialItem?.publishDate || defaultDate || localDateKey(new Date()))
  );
  const [platform, setPlatform] = useState(initialItem?.platform || 'youtube');
  const [contentType, setContentType] = useState(initialItem?.contentType || 'Long Form');
  const [selectedFileId, setSelectedFileId] = useState(initialItem?.fileId || '');
  const [videoTitle, setVideoTitle] = useState(initialItem?.videoTitle || '');
  const [caption, setCaption] = useState(initialItem?.caption || '');
  const [hashtags, setHashtags] = useState((initialItem?.hashtags || []).join(' '));
  const [instructions, setInstructions] = useState(initialItem?.instructions || '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (!title.trim()) {
      setError('Title is required');
      return;
    }

    try {
      setIsSubmitting(true);
      setError('');

      const targetDate = publishDate || initialItem?.publishDate || defaultDate || localDateKey(new Date());
      const targetTime = publishTime || '12:00';
      const [tHours, tMinutes] = targetTime.split(':').map((n) => parseInt(n, 10));

      const now = new Date();
      const scheduledDateTime = new Date(`${targetDate}T${String(tHours).padStart(2, '0')}:${String(tMinutes).padStart(2, '0')}:00`);

      // If creating a new item, ensure it's not in the past
      if (!initialItem && scheduledDateTime < now) {
        setError('Cannot schedule tasks for a past date or time.');
        setIsSubmitting(false);
        return;
      }

      const matchedFile = availableFiles.find((f) => f.id === selectedFileId);

      await onSave({
        id: initialItem?.id,
        title: title.trim(),
        publishDate: targetDate,
        publishTime: targetTime,
        fileId: matchedFile?.id || undefined,
        fileName: matchedFile?.name || undefined,
        fileSize: matchedFile?.size || undefined,
        fileType: matchedFile?.fileType || undefined,
        downloadUrl: matchedFile?.downloadUrl || matchedFile?.fileUrl || initialItem?.downloadUrl || undefined,
        contentType: contentType || matchedFile?.category || 'Long Form',
        platform: platform || 'youtube',
        status: initialItem?.status || 'draft',
        videoTitle: videoTitle.trim(),
        caption: caption.trim(),
        // "#a #b", "a, b" or one per line all become ['#a', '#b']
        hashtags: hashtags
          .split(/[\s,]+/)
          .map((h) => h.trim())
          .filter(Boolean)
          .map((h) => (h.startsWith('#') ? h : `#${h}`)),
        instructions: instructions.trim(),
      });
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save content item');
      setIsSubmitting(false);
    }
  };

  return (
    <div className="amp-modal-scrim fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div
        className="amp-modal w-full max-w-md max-h-[calc(100vh-2rem)] overflow-y-auto rounded-2xl border p-6 shadow-2xl relative animate-in fade-in zoom-in-95 duration-200"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="amp-modal-head flex items-center justify-between pb-4 border-b border-[var(--border-subtle)]">
          <h3 className="text-base font-bold text-[var(--text-primary)]">
            {initialItem ? 'Edit Content Plan' : 'Schedule Content Plan'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          ><SFIcon icon={sfXmark} className="w-4 h-4" /></button>
        </div>

        {error && (
          <div className="mt-4 p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
              Title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Episode 12 - Deep Dive Breakdown"
              className="w-full h-9 px-3 rounded-lg text-xs bg-[var(--bg-app)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--color-primary)]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                Date *
              </label>
              <input
                type="date"
                required
                value={publishDate}
                onChange={(e) => setPublishDate(e.target.value)}
                className="w-full h-9 px-2 rounded-lg text-xs bg-[var(--bg-app)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--color-primary)]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                Time
              </label>
              <input
                type="time"
                value={publishTime}
                onChange={(e) => setPublishTime(e.target.value)}
                className="w-full h-9 px-2 rounded-lg text-xs bg-[var(--bg-app)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--color-primary)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                Type
              </label>
              <select
                value={contentType}
                onChange={(e) => setContentType(e.target.value)}
                className="w-full h-9 px-2 rounded-lg text-xs bg-[var(--bg-app)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--color-primary)] cursor-pointer"
              >
                <option value="Long Form">Long Form</option>
                <option value="Short Form">Short Form</option>
                <option value="Podcast">Podcast</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                Platform
              </label>
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                className="w-full h-9 px-2 rounded-lg text-xs bg-[var(--bg-app)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--color-primary)] cursor-pointer"
              >
                <option value="youtube">YouTube</option>
                <option value="instagram">Instagram</option>
                <option value="tiktok">TikTok</option>
                <option value="linkedin">LinkedIn</option>
                <option value="x">X / Twitter</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
              Select Deliverable / File
            </label>
            <select
              value={selectedFileId}
              onChange={(e) => setSelectedFileId(e.target.value)}
              className="w-full h-9 px-2.5 rounded-lg text-xs bg-[var(--bg-app)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--color-primary)] cursor-pointer"
            >
              <option value="">-- Choose from Files & Deliverables --</option>
              {availableFiles.map((file) => (
                <option key={file.id} value={file.id}>
                  {file.name} {file.category ? `(${file.category})` : ''}
                </option>
              ))}
            </select>
            <p className="mt-1 text-[11px] text-[var(--text-muted)]">
              Its video and thumbnail links are what the client previews and downloads.
            </p>
          </div>

          <div className="rounded-xl p-2.5" style={{ background: 'rgba(47,95,138,.07)', boxShadow: 'inset 3px 0 0 #2f5f8a' }}>
            <label className="block text-xs font-semibold mb-1" style={{ color: '#2f5f8a' }}>
              Video title <span className="font-normal text-[var(--text-muted)]">· what the client pastes as the title</span>
            </label>
            <input
              type="text"
              value={videoTitle}
              onChange={(e) => setVideoTitle(e.target.value)}
              placeholder="e.g. Why one conversation beats 30 posts | Ep. 12"
              className="w-full h-9 px-3 rounded-lg text-xs bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[#2f5f8a]"
            />
          </div>

          <div className="rounded-xl p-2.5" style={{ background: 'rgba(47,122,82,.07)', boxShadow: 'inset 3px 0 0 #2f7a52' }}>
            <label className="block text-xs font-semibold mb-1" style={{ color: '#2f7a52' }}>
              Caption
            </label>
            <textarea
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              rows={3}
              placeholder="What the client posts with it"
              className="w-full px-3 py-2 rounded-lg text-xs bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--color-primary)] resize-y"
            />
          </div>

          <div className="rounded-xl p-2.5" style={{ background: 'rgba(106,79,163,.07)', boxShadow: 'inset 3px 0 0 #6a4fa3' }}>
            <label className="block text-xs font-semibold mb-1" style={{ color: '#6a4fa3' }}>
              Hashtags
            </label>
            <input
              type="text"
              value={hashtags}
              onChange={(e) => setHashtags(e.target.value)}
              placeholder="#podcast #founders"
              className="w-full h-9 px-3 rounded-lg text-xs bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--color-primary)]"
            />
          </div>

          <div className="rounded-xl p-2.5" style={{ background: 'rgba(138,90,34,.08)', boxShadow: 'inset 3px 0 0 #8a5a22' }}>
            <label className="block text-xs font-semibold mb-1" style={{ color: '#8a5a22' }}>
              Note for the client
            </label>
            <input
              type="text"
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="e.g. Pin the first comment"
              className="w-full h-9 px-3 rounded-lg text-xs bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--color-primary)]"
            />
          </div>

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
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary)]/90 transition-all flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-50"
            ><SFIcon icon={sfCheckmark} className="w-3.5 h-3.5" /><span>{isSubmitting ? 'Saving...' : initialItem ? 'Update Post' : 'Add Content Plan'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function CalendarItemModal(props: CalendarItemModalProps) {
  if (!props.isOpen) return null;
  // Key forces fresh component instance whenever opened or switching item/defaultDate, resetting state purely without useEffect setState
  const formKey = `${props.initialItem?.id || 'new'}-${props.defaultDate || ''}-${props.defaultTime || ''}`;
  return <CalendarItemForm key={formKey} {...props} />;
}

