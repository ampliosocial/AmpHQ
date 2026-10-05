'use client';

import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { UserRole } from '@/types/crm';
import { UserManagementItem } from '@/actions/users';
import { CreateUserSchema, CreateUserFormValues } from '@/features/users/schema';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import CustomDropdown from '@/components/pipeline/CustomDropdown';
import { UserPlus, UserCheck, Eye, EyeOff } from 'lucide-react';

interface UserModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUserRole: UserRole;
  userToEdit?: UserManagementItem | null;
  onSubmit: (data: {
    username: string;
    password?: string;
    fullName?: string;
    role: UserRole;
  }) => Promise<{ success: boolean; error?: string }>;
}

const ROLE_OPTIONS: { value: UserRole; label: string; level: number }[] = [
  { value: 'editor', label: 'Manager (Pipeline & Sample Leads)', level: 2 },
  { value: 'agency_owner', label: 'Agency Owner (Manage Agency & Team)', level: 3 },
  { value: 'super_admin', label: 'Super Admin (Full Platform Control)', level: 4 },
  { value: 'client', label: 'Client (Read-Only Portal)', level: 1 },
];

export default function UserModal({
  isOpen,
  onClose,
  currentUserRole,
  userToEdit,
  onSubmit,
}: UserModalProps) {
  const isEditing = Boolean(userToEdit);
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const currentLevel = ROLE_OPTIONS.find((r) => r.value === currentUserRole)?.level || 3;
  const availableRoles = ROLE_OPTIONS.filter((r) => r.level <= currentLevel).map((r) => ({
    value: r.value,
    label: r.label,
  }));

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<CreateUserFormValues>({
    resolver: zodResolver(CreateUserSchema),
    defaultValues: {
      username: userToEdit?.username || '',
      fullName: userToEdit?.full_name || '',
      password: '',
      role: userToEdit?.role || 'editor',
    },
  });

  const selectedRole = watch('role');

  const onFormSubmit = async (values: CreateUserFormValues) => {
    setServerError(null);
    try {
      const res = await onSubmit({
        username: values.username.trim(),
        fullName: values.fullName?.trim() || undefined,
        password: values.password || undefined,
        role: values.role,
      });

      if (!res.success) {
        setServerError(res.error || 'Operation failed.');
      } else {
        onClose();
      }
    } catch (err: unknown) {
      setServerError(err instanceof Error ? err.message : 'An error occurred');
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md p-5">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-[var(--radius-md)] flex items-center justify-center bg-[var(--color-primary-subtle)] text-[var(--color-primary)]">
              {isEditing ? <UserCheck className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
            </div>
            <DialogTitle>
              {isEditing ? `Edit Manager / User (@${userToEdit?.username})` : 'Create New Manager / User'}
            </DialogTitle>
          </div>
          <DialogDescription>
            {isEditing
              ? 'Update user credentials, role permissions, or display name.'
              : 'Add a new member to your agency workspace.'}
          </DialogDescription>
        </DialogHeader>

        {serverError && (
          <div className="p-2.5 rounded-[var(--radius-md)] text-xs border bg-rose-50 border-rose-200 text-rose-600 dark:bg-rose-950/30 dark:border-rose-900/50 dark:text-rose-400">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onFormSubmit)} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold mb-1 text-[var(--text-secondary)]">
              Manager Username <span className="text-rose-500">*</span>
            </label>
            <Input
              {...register('username')}
              placeholder="e.g. manager_john"
              disabled={isSubmitting}
            />
            {errors.username && (
              <p className="text-[11px] text-rose-500 mt-1">{errors.username.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1 text-[var(--text-secondary)]">
              Full Name / Display Name
            </label>
            <Input
              {...register('fullName')}
              placeholder="e.g. John Doe"
              disabled={isSubmitting}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1 text-[var(--text-secondary)]">
              {isEditing ? 'Reset Password (Leave blank to keep unchanged)' : 'Login Password'} {!isEditing && <span className="text-rose-500">*</span>}
            </label>
            <div className="relative flex items-center">
              <Input
                type={showPassword ? 'text' : 'password'}
                {...register('password')}
                placeholder={isEditing ? 'Enter new password to reset' : 'Min 6 characters'}
                disabled={isSubmitting}
                className="pr-9"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2.5 p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                title={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
            {errors.password && (
              <p className="text-[11px] text-rose-500 mt-1">{errors.password.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1 text-[var(--text-secondary)]">
              Assigned Role <span className="text-rose-500">*</span>
            </label>
            <CustomDropdown
              value={selectedRole}
              options={availableRoles}
              onChange={(val) => setValue('role', val as UserRole)}
              size="md"
              className="w-full"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border-subtle)] mt-4">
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
              {isSubmitting ? 'Saving...' : isEditing ? 'Update User' : 'Create User'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
