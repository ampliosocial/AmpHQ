'use client';

import React, { useState } from 'react';
import { ICP_TIERS, OUTREACH_CHANNELS, POTENTIAL_OPTIONS, sanitizeUrlValue } from '@/lib/constants';
import CustomDropdown from './CustomDropdown';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faXmark, faPlus } from '@fortawesome/free-solid-svg-icons';
import { faYoutube, faLinkedin } from '@fortawesome/free-brands-svg-icons';

import { LeadSet } from '@/types/crm';

interface AddGuestModalProps {
  isOpen: boolean;
  sets?: LeadSet[];
  activeSetId?: string;
  isYtSorting?: boolean;
  onClose: () => void;
  onSubmit: (guestData: Record<string, unknown>) => Promise<void>;
}

export default function AddLeadModal({
  isOpen,
  sets = [],
  activeSetId,
  isYtSorting = false,
  onClose,
  onSubmit,
}: AddGuestModalProps) {
  const [formData, setFormData] = useState({
    name: '',
    company: '',
    website: '',
    youtube: '',
    linkedin: '',
    email: '',
    episode: '',
    episode_link: '',
    set_id: activeSetId && activeSetId !== 'all' && activeSetId !== 'unassigned' ? activeSetId : '',
    icp_tier: 'unmapped',
    outreach_channel: 'unmapped',
    potential: 'unmapped',
    role: '',
    notes: '',
  });
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) return;

    const sanitizedData = {
      ...formData,
      website: sanitizeUrlValue(formData.website),
      youtube: sanitizeUrlValue(formData.youtube),
      linkedin: sanitizeUrlValue(formData.linkedin),
      episode_link: sanitizeUrlValue(formData.episode_link),
    };

    setLoading(true);
    try {
      await onSubmit(sanitizedData);
      onClose();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{
        backgroundColor: 'rgba(0, 0, 0, 0.6)',
        backdropFilter: 'blur(4px)',
      }}
    >
      <div
        className="w-full max-w-xl border animate-in fade-in zoom-in-95 duration-150"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          borderRadius: 'var(--radius-xl)',
          boxShadow: 'var(--shadow-xl)',
          padding: 'var(--space-6)',
        }}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between pb-4 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
          <div>
            <h2 style={{ fontSize: 'var(--text-base)', fontWeight: 'var(--font-extrabold)', color: 'var(--text-primary)' }}>
              Add New Lead
            </h2>
            <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
              Directly insert into your agency&apos;s active outreach pipeline.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-[var(--radius-sm)] transition-colors cursor-pointer flex items-center justify-center"
            style={{ color: 'var(--text-muted)' }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = 'var(--bg-surface-hover)';
              e.currentTarget.style.color = 'var(--text-primary)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = 'transparent';
              e.currentTarget.style.color = 'var(--text-muted)';
            }}
          >
            <FontAwesomeIcon icon={faXmark} className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Form */}
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
              Guest / Lead Name *
            </label>
            <input
              required
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              placeholder="Enter full name"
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
              Company / Channel Name
            </label>
            <input
              type="text"
              name="company"
              value={formData.company}
              onChange={handleChange}
              placeholder="Enter company or channel name"
              className="w-full text-xs px-3 py-2 border rounded-[var(--radius-md)] focus:outline-none focus:ring-1"
              style={{
                backgroundColor: 'var(--bg-app)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                Email Address
              </label>
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="name@example.com"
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
                Website URL
              </label>
              <input
                type="text"
                name="website"
                value={formData.website}
                onChange={handleChange}
                placeholder="https://..."
                className="w-full text-xs px-3 py-2 border rounded-[var(--radius-md)] focus:outline-none focus:ring-1"
                style={{
                  backgroundColor: 'var(--bg-app)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                <FontAwesomeIcon icon={faYoutube} style={{ color: '#FF0000' }} className="w-3.5 h-3.5" />
                <span>YouTube Channel</span>
              </label>
              <input
                type="text"
                name="youtube"
                value={formData.youtube}
                onChange={handleChange}
                placeholder="https://youtube.com/@..."
                className="w-full text-xs px-3 py-2 border rounded-[var(--radius-md)] focus:outline-none focus:ring-1"
                style={{
                  backgroundColor: 'var(--bg-app)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                <FontAwesomeIcon icon={faLinkedin} style={{ color: '#0A66C2' }} className="w-3 h-3" />
                <span>LinkedIn Profile</span>
              </label>
              <input
                type="text"
                name="linkedin"
                value={formData.linkedin}
                onChange={handleChange}
                placeholder="https://linkedin.com/in/..."
                className="w-full text-xs px-3 py-2 border rounded-[var(--radius-md)] focus:outline-none focus:ring-1"
                style={{
                  backgroundColor: 'var(--bg-app)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>
          </div>

          {sets.length > 0 && (
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                Target Set (Sheet / Group)
              </label>
              <CustomDropdown
                value={formData.set_id}
                options={[
                  { value: '', label: '(No Set / Unassigned)' },
                  ...sets.map((s) => ({ value: s.id, label: s.set_name })),
                ]}
                onChange={(val) => setFormData((prev) => ({ ...prev, set_id: val }))}
                size="md"
                className="w-full"
              />
            </div>
          )}

          {isYtSorting ? (
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                Potential
              </label>
              <CustomDropdown
                value={formData.potential || 'good'}
                options={POTENTIAL_OPTIONS}
                isStatus={true}
                onChange={(val) => setFormData((prev) => ({ ...prev, potential: val }))}
                size="md"
                className="w-full"
              />
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                  ICP Tier
                </label>
                <CustomDropdown
                  value={formData.icp_tier}
                  options={ICP_TIERS}
                  onChange={(val) => setFormData((prev) => ({ ...prev, icp_tier: val }))}
                  size="md"
                  className="w-full"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                  Outreach Strategy
                </label>
                <CustomDropdown
                  value={formData.outreach_channel}
                  options={OUTREACH_CHANNELS}
                  onChange={(val) => setFormData((prev) => ({ ...prev, outreach_channel: val }))}
                  size="md"
                  className="w-full"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
              Notes / Context
            </label>
            <textarea
              name="notes"
              rows={2}
              value={formData.notes}
              onChange={handleChange}
              placeholder="Key talking points, reference timestamps, or production gaps..."
              className="w-full text-xs px-3 py-2 border rounded-[var(--radius-md)] focus:outline-none focus:ring-1"
              style={{
                backgroundColor: 'var(--bg-app)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold rounded-[var(--radius-md)] cursor-pointer"
              style={{
                backgroundColor: 'transparent',
                color: 'var(--text-secondary)',
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-[var(--radius-md)] cursor-pointer transition-all"
              style={{
                backgroundColor: 'var(--color-primary)',
                color: '#ffffff',
              }}
            >
              <FontAwesomeIcon icon={faPlus} className="w-3.5 h-3.5" />
              <span>{loading ? 'Creating...' : 'Direct Publish Lead'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
