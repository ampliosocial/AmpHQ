'use client';

import React, { useState } from 'react';
import { ClientProject } from '@/types/portal';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faXmark, faCheck } from '@fortawesome/free-solid-svg-icons';

interface ProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: Partial<ClientProject>) => Promise<void>;
  initialProject?: ClientProject | null;
  defaultStatus?: ClientProject['status'];
}

export default function ProjectModal({
  isOpen,
  onClose,
  onSave,
  initialProject,
  defaultStatus,
}: ProjectModalProps) {
  const [title, setTitle] = useState(initialProject?.title || '');
  const [type, setType] = useState<ClientProject['type']>(initialProject?.type || 'YouTube Long-Form');
  const [description, setDescription] = useState(initialProject?.description || '');
  const [status, setStatus] = useState<ClientProject['status']>(
    initialProject?.status || defaultStatus || 'In Production'
  );
  const [currentMilestone, setCurrentMilestone] = useState(
    initialProject?.currentMilestone || 'Initial Cut Editing'
  );
  const [progress, setProgress] = useState(initialProject?.progress ?? 25);
  const [assignedEditor, setAssignedEditor] = useState(
    initialProject?.assignedEditor || 'Alex Morgan'
  );
  const [dueDate, setDueDate] = useState(
    initialProject?.dueDate || new Date().toISOString().slice(0, 10)
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Project title is required');
      return;
    }

    try {
      setIsSubmitting(true);
      setError('');
      await onSave({
        id: initialProject?.id,
        title: title.trim(),
        type,
        description: description.trim(),
        status,
        currentMilestone: currentMilestone.trim(),
        progress: Number(progress),
        assignedEditor: assignedEditor.trim(),
        dueDate,
      });
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save project');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
      <div
        className="w-full max-w-lg rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-2xl relative animate-in fade-in zoom-in-95 duration-150"
      >
        <div className="flex items-center justify-between pb-4 border-b border-[#F3F4F6]">
          <h3 className="text-[15px] font-bold text-[#111827]">
            {initialProject ? 'Edit Deliverable' : 'New Deliverable'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6] transition-colors cursor-pointer"
          >
            <FontAwesomeIcon icon={faXmark} className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="mt-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#374151] mb-1">
              Title <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Episode 42: Master Key Strategies"
              className="w-full h-9 px-3 rounded-lg text-xs font-medium bg-[#F9FAFB] focus:bg-white border border-[#E5E7EB] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#3B82F6] focus:ring-1 focus:ring-[#3B82F6] transition-all"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#374151] mb-1">
                Type
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as ClientProject['type'])}
                className="w-full h-9 px-2.5 rounded-lg text-xs font-medium bg-[#F9FAFB] focus:bg-white border border-[#E5E7EB] text-[#111827] focus:outline-none focus:border-[#3B82F6] focus:ring-1 focus:ring-[#3B82F6] cursor-pointer transition-all"
              >
                <option value="YouTube Long-Form">YouTube Long-Form</option>
                <option value="Podcast Episode">Podcast Episode</option>
                <option value="Short-Form Reels/TikTok">Short-Form Reels/TikTok</option>
                <option value="Thumbnail & Packaging">Thumbnail & Packaging</option>
                <option value="Brand Package">Brand Package</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#374151] mb-1">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ClientProject['status'])}
                className="w-full h-9 px-2.5 rounded-lg text-xs font-medium bg-[#F9FAFB] focus:bg-white border border-[#E5E7EB] text-[#111827] focus:outline-none focus:border-[#3B82F6] focus:ring-1 focus:ring-[#3B82F6] cursor-pointer transition-all"
              >
                <option value="In Production">In Production</option>
                <option value="Review & Approval">Review & Approval</option>
                <option value="Revision Requested">Revision Requested</option>
                <option value="Approved">Approved</option>
                <option value="Completed">Completed</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#374151] mb-1">
              Description / Scope
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Scope details, target duration, key editing requirements..."
              className="w-full p-2.5 rounded-lg text-xs font-medium bg-[#F9FAFB] focus:bg-white border border-[#E5E7EB] text-[#374151] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#3B82F6] focus:ring-1 focus:ring-[#3B82F6] resize-none transition-all"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#374151] mb-1">
                Current Milestone
              </label>
              <input
                type="text"
                value={currentMilestone}
                onChange={(e) => setCurrentMilestone(e.target.value)}
                placeholder="e.g. Rough Cut Assembly"
                className="w-full h-9 px-3 rounded-lg text-xs font-medium bg-[#F9FAFB] focus:bg-white border border-[#E5E7EB] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#3B82F6] focus:ring-1 focus:ring-[#3B82F6] transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#374151] mb-1">
                Progress ({progress}%)
              </label>
              <input
                type="range"
                min="0"
                max="100"
                value={progress}
                onChange={(e) => setProgress(Number(e.target.value))}
                className="w-full mt-2 accent-[#3B82F6] cursor-pointer"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#374151] mb-1">
                Assigned Editor
              </label>
              <input
                type="text"
                value={assignedEditor}
                onChange={(e) => setAssignedEditor(e.target.value)}
                placeholder="Editor name"
                className="w-full h-9 px-3 rounded-lg text-xs font-medium bg-[#F9FAFB] focus:bg-white border border-[#E5E7EB] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#3B82F6] focus:ring-1 focus:ring-[#3B82F6] transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#374151] mb-1">
                Due Date
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full h-9 px-3 rounded-lg text-xs font-medium bg-[#F9FAFB] focus:bg-white border border-[#E5E7EB] text-[#374151] focus:outline-none focus:border-[#3B82F6] focus:ring-1 focus:ring-[#3B82F6] transition-all"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-4 border-t border-[#F3F4F6]">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-3.5 py-2 rounded-lg text-xs font-medium text-[#4B5563] hover:text-[#111827] hover:bg-[#F3F4F6] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 rounded-lg text-xs font-medium bg-[#2563EB] text-white hover:bg-[#1D4ED8] transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-xs"
            >
              <FontAwesomeIcon icon={faCheck} className="w-3.5 h-3.5" />
              <span>{isSubmitting ? 'Saving...' : initialProject ? 'Update Deliverable' : 'Create Deliverable'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
