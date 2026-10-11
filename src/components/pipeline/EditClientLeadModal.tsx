'use client';

import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Guest } from '@/types/crm';
import { CLIENT_STATUSES, sanitizeUrlValue } from '@/lib/constants';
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
import { Edit2 } from 'lucide-react';

interface EditClientLeadModalProps {
  isOpen: boolean;
  onClose: () => void;
  guest: Guest | null;
  onSave: (guestId: string, updatedData: Partial<Guest>) => Promise<void>;
}

interface ClientLeadFormValues {
  company: string;
  name: string;
  email: string;
  website?: string;
  youtube?: string;
  linkedin?: string;
  package_amount?: string;
  client_status: string;
  podcast: number;
  long_form: number;
  short_form: number;
  thumbnails: number;
}

export default function EditClientLeadModal({
  isOpen,
  onClose,
  guest,
  onSave,
}: EditClientLeadModalProps) {
  const [selectedStatus, setSelectedStatus] = useState('active');

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ClientLeadFormValues>({
    defaultValues: {
      company: '',
      name: '',
      email: '',
      website: '',
      youtube: '',
      linkedin: '',
      package_amount: '',
      client_status: 'active',
      podcast: 0,
      long_form: 0,
      short_form: 0,
      thumbnails: 0,
    },
  });

  const [prevGuestId, setPrevGuestId] = useState<string | null>(null);
  if (guest && guest.id !== prevGuestId) {
    setPrevGuestId(guest.id);
    setSelectedStatus(guest.client_status || guest.status || 'active');
  }

  useEffect(() => {
    if (guest) {
      const status = guest.client_status || guest.status || 'active';
      reset({
        company: guest.company || '',
        name: guest.name || '',
        email: guest.email || '',
        website: guest.website || '',
        youtube: guest.youtube || '',
        linkedin: guest.linkedin || '',
        package_amount: guest.package_amount || '',
        client_status: status,
        podcast: guest.client_services?.podcast || 0,
        long_form: guest.client_services?.long_form || 0,
        short_form: guest.client_services?.short_form || 0,
        thumbnails: guest.client_services?.thumbnails || 0,
      });
    }
  }, [guest, reset]);

  const statusOptions = CLIENT_STATUSES.map((st) => ({
    value: st.value,
    label: st.label,
    color: st.color,
    bg: st.bg,
  }));

  const onFormSubmit = async (data: ClientLeadFormValues) => {
    if (!guest) return;

    const payload: Partial<Guest> = {
      name: data.name.trim(),
      company: data.company.trim(),
      email: data.email?.trim() || '',
      website: sanitizeUrlValue(data.website),
      youtube: sanitizeUrlValue(data.youtube),
      linkedin: sanitizeUrlValue(data.linkedin),
      package_amount: data.package_amount?.trim() || '',
      client_status: selectedStatus || 'active',
      client_services: {
        podcast: Number(data.podcast) || 0,
        long_form: Number(data.long_form) || 0,
        short_form: Number(data.short_form) || 0,
        thumbnails: Number(data.thumbnails) || 0,
      },
    };

    await onSave(guest.id, payload);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2 text-[var(--color-primary)]">
            <Edit2 className="h-5 w-5" />
            <DialogTitle className="text-lg font-bold">Edit Client</DialogTitle>
          </div>
          <DialogDescription className="text-xs text-[var(--text-muted)]">
            Update client details, deliverables, package amount, and status.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onFormSubmit)} className="space-y-3 pt-1">
          {/* Company & Client Name */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="font-medium-12 text-[var(--text-primary)]">
                Company Name <span className="text-rose-500">*</span>
              </label>
              <Input
                {...register('company', { required: 'Company name is required' })}
                placeholder="e.g. Acme Media Corp"
              />
              {errors.company && (
                <p className="font-medium-11 text-rose-500">{errors.company.message}</p>
              )}
            </div>

            <div className="space-y-1">
              <label className="font-medium-12 text-[var(--text-primary)]">
                Client (POC Name) <span className="text-rose-500">*</span>
              </label>
              <Input
                {...register('name', { required: 'Client name is required' })}
                placeholder="e.g. Alex Morgan"
              />
              {errors.name && (
                <p className="font-medium-11 text-rose-500">{errors.name.message}</p>
              )}
            </div>
          </div>

          {/* Email & Package Amount */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--text-primary)]">
                Email Address
              </label>
              <Input
                {...register('email')}
                type="email"
                placeholder="alex@company.com"
                className="text-xs font-mono"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--text-primary)]">
                Package Amount
              </label>
              <Input
                {...register('package_amount')}
                placeholder="e.g. $2,500 / mo"
                className="text-xs"
              />
            </div>
          </div>

          {/* Client Status (Full width dropdown with tight layout) */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-primary)]">
              Client Status
            </label>
            <div className="w-full">
              <CustomDropdown
                value={selectedStatus}
                options={statusOptions}
                isStatus={true}
                onChange={(val) => {
                  setSelectedStatus(val);
                  setValue('client_status', val);
                }}
                className="w-full"
                buttonClassName="w-full"
                width="100%"
              />
            </div>
          </div>

          {/* Deliverables / Services Quantity */}
          <div className="p-3 rounded-[var(--radius-md)] border space-y-2.5 bg-[var(--bg-subtle)] border-[var(--border-subtle)]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[var(--text-primary)]">
                Services & Deliverables
              </span>
              <span className="text-[10px] text-[var(--text-muted)]">
                Specify monthly deliverable quantities
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[var(--text-secondary)]">Podcast</label>
                <Input
                  {...register('podcast', { valueAsNumber: true })}
                  type="number"
                  min="0"
                  placeholder="0"
                  className="text-xs text-center font-bold"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[var(--text-secondary)]">Long Form</label>
                <Input
                  {...register('long_form', { valueAsNumber: true })}
                  type="number"
                  min="0"
                  placeholder="0"
                  className="text-xs text-center font-bold"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[var(--text-secondary)]">Short Form</label>
                <Input
                  {...register('short_form', { valueAsNumber: true })}
                  type="number"
                  min="0"
                  placeholder="0"
                  className="text-xs text-center font-bold"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[var(--text-secondary)]">Thumbnails</label>
                <Input
                  {...register('thumbnails', { valueAsNumber: true })}
                  type="number"
                  min="0"
                  placeholder="0"
                  className="text-xs text-center font-bold"
                />
              </div>
            </div>
          </div>

          {/* Social Links (Website, YouTube, LinkedIn) */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-[var(--text-primary)]">
              Social Profiles & Website
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <Input
                {...register('website')}
                placeholder="Website URL"
                className="text-xs"
              />
              <Input
                {...register('youtube')}
                placeholder="YouTube URL"
                className="text-xs"
              />
              <Input
                {...register('linkedin')}
                placeholder="LinkedIn URL"
                className="text-xs"
              />
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="text-xs h-8 px-3"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="text-xs h-8 px-4 font-semibold"
            >
              {isSubmitting ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
