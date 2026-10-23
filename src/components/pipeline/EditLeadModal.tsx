'use client';

import React, { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ICP_TIERS,
  OUTREACH_CHANNELS,
  POTENTIAL_OPTIONS,
  CLASSIFICATION_SELECT_OPTIONS,
  sanitizeUrlValue,
} from '@/lib/constants';
import { LeadSchema, LeadFormValues } from '@/features/pipeline/schema';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import CustomDropdown from './CustomDropdown';
import { Guest, LeadSet } from '@/types/crm';
import { Edit2 } from 'lucide-react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faYoutube, faLinkedin } from '@fortawesome/free-brands-svg-icons';

interface EditLeadModalProps {
  isOpen: boolean;
  lead?: Guest | null;
  guest?: Guest | null;
  sets?: LeadSet[];
  isYtSorting?: boolean;
  onClose: () => void;
  onSave: (guestId: string, updatedData: Partial<Guest>) => Promise<void>;
}

export default function EditLeadModal({
  isOpen,
  lead,
  guest: guestProp,
  sets = [],
  isYtSorting = false,
  onClose,
  onSave,
}: EditLeadModalProps) {
  const guest = lead || guestProp || null;
  const [selectedClassification, setSelectedClassification] = useState('unclassified');

  const {
    register,
    handleSubmit,
    setValue,
    control,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<LeadFormValues>({
    resolver: zodResolver(LeadSchema),
    defaultValues: {
      name: '',
      company: '',
      website: '',
      youtube: '',
      linkedin: '',
      email: '',
      set_id: '',
      icp_tier: 'unmapped',
      outreach_channel: 'unmapped',
      potential: 'unmapped',
      role: '',
      notes: '',
    },
  });

  const selectedSetId = useWatch({ control, name: 'set_id' });
  const selectedIcp = useWatch({ control, name: 'icp_tier' });
  const selectedOutreach = useWatch({ control, name: 'outreach_channel' });
  const selectedPotential = useWatch({ control, name: 'potential' });

  const [prevGuestId, setPrevGuestId] = useState<string | null>(null);
  if (guest && guest.id !== prevGuestId) {
    setPrevGuestId(guest.id);
    setSelectedClassification(guest.yt_classification?.tier || 'unclassified');
  }

  useEffect(() => {
    if (guest) {
      reset({
        name: guest.name || '',
        company: guest.company || '',
        website: guest.website || '',
        youtube: guest.youtube || '',
        linkedin: guest.linkedin || '',
        email: guest.email || '',
        set_id: guest.set_id || '',
        icp_tier: guest.icp_tier || 'unmapped',
        outreach_channel: guest.outreach_channel || 'unmapped',
        potential: (guest.potential as 'unmapped' | 'good' | 'special_case' | 'bad') || 'unmapped',
        role: guest.role || '',
        notes: guest.notes || '',
        mail_body: guest.mail_body || '',
        episode_link: guest.episode_link || '',
      });
    }
  }, [guest, reset]);

  const onFormSubmit = async (data: LeadFormValues) => {
    if (!guest) return;

    const payload: Partial<Guest> = {
      ...data,
      website: sanitizeUrlValue(data.website),
      youtube: sanitizeUrlValue(data.youtube),
      linkedin: sanitizeUrlValue(data.linkedin),
      episode_link: sanitizeUrlValue(data.episode_link),
    };

    if (isYtSorting) {
      if (selectedClassification && selectedClassification !== 'unclassified') {
        payload.yt_classification = {
          ...(guest.yt_classification || {
            channelId: '',
            title: data.company || data.name || '',
            uploadRhythm: 'Active',
            medianMinutes: 30,
            pct20MinPlus: 50,
            pct40MinPlus: 20,
            daysSinceLastUpload: 5,
            uploadsLast30d: 4,
            subscribers: 10000,
            score: 80,
            signals: ['Manual classification'],
            reasons: 'Manually selected during edit',
            classifiedAt: new Date().toISOString(),
          }),
          tier: (selectedClassification === 'other' ? '' : selectedClassification) as 'A' | 'B' | 'C' | '',
          verdict: selectedClassification === 'A' ? 'podcast' : selectedClassification === 'B' ? 'long_form' : 'other',
        };
      } else {
        payload.yt_classification = undefined;
      }
    }

    await onSave(guest.id, payload);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-xl p-6 max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2 text-[var(--color-primary)]">
            <Edit2 className="w-5 h-5" />
            <DialogTitle className="text-lg font-bold">Edit Lead</DialogTitle>
          </div>
          <DialogDescription className="text-xs text-[var(--text-muted)]">
            Update contact info, platform links, outreach strategy, and notes.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onFormSubmit)} className="space-y-3.5 mt-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1 text-[var(--text-secondary)]">
                Lead / Contact Name <span className="text-rose-500">*</span>
              </label>
              <Input
                {...register('name')}
                placeholder="Enter full name"
                disabled={isSubmitting}
              />
              {errors.name && (
                <p className="text-[11px] text-rose-500 mt-1">{errors.name.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1 text-[var(--text-secondary)]">
                Company / Channel Name
              </label>
              <Input
                {...register('company')}
                placeholder="Enter company or channel name"
                disabled={isSubmitting}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1 text-[var(--text-secondary)]">
                Email Address
              </label>
              <Input
                type="email"
                {...register('email')}
                placeholder="name@example.com"
                disabled={isSubmitting}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1 text-[var(--text-secondary)]">
                Role / Designation
              </label>
              <Input
                {...register('role')}
                placeholder="e.g. Founder, CEO, Host"
                disabled={isSubmitting}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div>
              <label className="block text-xs font-semibold mb-1 text-[var(--text-secondary)]">
                Website URL
              </label>
              <Input
                {...register('website')}
                placeholder="https://..."
                disabled={isSubmitting}
              />
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold mb-1 text-[var(--text-secondary)]">
                <FontAwesomeIcon icon={faYoutube} className="w-3.5 h-3.5 text-rose-600" />
                <span>YouTube</span>
              </label>
              <Input
                {...register('youtube')}
                placeholder="https://youtube.com/@..."
                disabled={isSubmitting}
              />
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold mb-1 text-[var(--text-secondary)]">
                <FontAwesomeIcon icon={faLinkedin} className="w-3.5 h-3.5 text-sky-600" />
                <span>LinkedIn</span>
              </label>
              <Input
                {...register('linkedin')}
                placeholder="https://linkedin.com/in/..."
                disabled={isSubmitting}
              />
            </div>
          </div>

          {sets.length > 0 && (
            <div>
              <label className="block text-xs font-semibold mb-1 text-[var(--text-secondary)]">
                Target Set
              </label>
              <CustomDropdown
                value={selectedSetId || ''}
                options={[
                  { value: '', label: '(No Set / Unassigned)' },
                  ...sets.map((s) => ({ value: s.id, label: s.set_name || `Set #${s.set_number}` })),
                ]}
                onChange={(val) => setValue('set_id', val || null)}
                size="md"
                className="w-full"
              />
            </div>
          )}

          {isYtSorting ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1 text-[var(--text-secondary)]">
                  Classification
                </label>
                <CustomDropdown
                  value={selectedClassification || 'unclassified'}
                  options={CLASSIFICATION_SELECT_OPTIONS}
                  isStatus={true}
                  onChange={(val) => setSelectedClassification(val)}
                  size="md"
                  className="w-full"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1 text-[var(--text-secondary)]">
                  Potential
                </label>
                <CustomDropdown
                  value={selectedPotential || 'unmapped'}
                  options={POTENTIAL_OPTIONS}
                  isStatus={true}
                  onChange={(val) => setValue('potential', val as 'unmapped' | 'good' | 'special_case' | 'bad')}
                  size="md"
                  className="w-full"
                />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1 text-[var(--text-secondary)]">
                  ICP Tier
                </label>
                <CustomDropdown
                  value={selectedIcp || 'unmapped'}
                  options={ICP_TIERS}
                  onChange={(val) => setValue('icp_tier', val)}
                  size="md"
                  className="w-full"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1 text-[var(--text-secondary)]">
                  Outreach Strategy
                </label>
                <CustomDropdown
                  value={selectedOutreach || 'unmapped'}
                  options={OUTREACH_CHANNELS}
                  onChange={(val) => setValue('outreach_channel', val)}
                  size="md"
                  className="w-full"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold mb-1 text-[var(--text-secondary)]">
              Notes / Context
            </label>
            <textarea
              {...register('notes')}
              rows={2}
              placeholder="Key talking points, reference timestamps, or notes..."
              className="w-full text-xs px-3 py-2 border rounded-[var(--radius-md)] focus:outline-none focus:border-[var(--color-primary)] transition-colors duration-200 bg-[var(--bg-app)] border-[var(--border-subtle)] text-[var(--text-primary)]"
              disabled={isSubmitting}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1 text-[var(--text-secondary)]">
              Mail Body
            </label>
            <textarea
              {...register('mail_body')}
              rows={3}
              placeholder="Draft email copy, personalized hooks, or message..."
              className="w-full text-xs px-3 py-2 border rounded-[var(--radius-md)] focus:outline-none focus:border-[var(--color-primary)] transition-colors duration-200 bg-[var(--bg-app)] border-[var(--border-subtle)] text-[var(--text-primary)]"
              disabled={isSubmitting}
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border-subtle)]">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
