'use client';

import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ICP_TIERS, OUTREACH_CHANNELS, POTENTIAL_OPTIONS, sanitizeUrlValue } from '@/lib/constants';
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
import { LeadSet } from '@/types/crm';
import { UserPlus } from 'lucide-react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faYoutube, faLinkedin } from '@fortawesome/free-brands-svg-icons';

interface AddLeadModalProps {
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
}: AddLeadModalProps) {
  const defaultSetId = activeSetId && activeSetId !== 'all' && activeSetId !== 'unassigned' ? activeSetId : '';

  const {
    register,
    handleSubmit,
    setValue,
    watch,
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
      set_id: defaultSetId,
      icp_tier: 'unmapped',
      outreach_channel: 'unmapped',
      potential: 'unmapped',
      role: '',
      notes: '',
    },
  });

  const selectedSetId = watch('set_id');
  const selectedIcp = watch('icp_tier');
  const selectedOutreach = watch('outreach_channel');
  const selectedPotential = watch('potential');

  const onFormSubmit = async (data: LeadFormValues) => {
    const sanitizedData = {
      ...data,
      website: sanitizeUrlValue(data.website),
      youtube: sanitizeUrlValue(data.youtube),
      linkedin: sanitizeUrlValue(data.linkedin),
      episode_link: sanitizeUrlValue(data.episode_link),
    };

    await onSubmit(sanitizedData);
    reset();
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-xl p-6 max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-[var(--radius-md)] flex items-center justify-center bg-[var(--color-primary-subtle)] text-[var(--color-primary)]">
              <UserPlus className="w-4 h-4" />
            </div>
            <DialogTitle>Add New Lead</DialogTitle>
          </div>
          <DialogDescription>
            Directly insert into your agency&apos;s active outreach pipeline.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onFormSubmit)} className="space-y-4 mt-2">
          <div>
            <label className="block text-xs font-semibold mb-1 text-[var(--text-secondary)]">
              Guest / Lead Name <span className="text-rose-500">*</span>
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
                Website URL
              </label>
              <Input
                {...register('website')}
                placeholder="https://..."
                disabled={isSubmitting}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold mb-1 text-[var(--text-secondary)]">
                <FontAwesomeIcon icon={faYoutube} className="w-3.5 h-3.5 text-rose-600" />
                <span>YouTube Channel</span>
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
                <span>LinkedIn Profile</span>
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
                Target Set (Sheet / Group)
              </label>
              <CustomDropdown
                value={selectedSetId || ''}
                options={[
                  { value: '', label: '(No Set / Unassigned)' },
                  ...sets.map((s) => ({ value: s.id, label: s.set_name })),
                ]}
                onChange={(val) => setValue('set_id', val || null)}
                size="md"
                className="w-full"
              />
            </div>
          )}

          {isYtSorting ? (
            <div>
              <label className="block text-xs font-semibold mb-1 text-[var(--text-secondary)]">
                Potential
              </label>
              <CustomDropdown
                value={selectedPotential || 'good'}
                options={POTENTIAL_OPTIONS}
                isStatus={true}
                onChange={(val) => setValue('potential', val as 'unmapped' | 'good' | 'special_case' | 'bad')}
                size="md"
                className="w-full"
              />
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
              placeholder="Key talking points, reference timestamps, or production gaps..."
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
              {isSubmitting ? 'Creating...' : 'Direct Publish Lead'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
