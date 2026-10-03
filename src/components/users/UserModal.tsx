'use client';

import React, { useState } from 'react';
import { UserRole } from '@/types/crm';
import { UserManagementItem } from '@/actions/users';
import CustomDropdown from '@/components/pipeline/CustomDropdown';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faXmark, faUserPlus, faUserPen, faEye, faEyeSlash } from '@fortawesome/free-solid-svg-icons';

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
  const [username, setUsername] = useState(userToEdit ? userToEdit.username : '');
  const [fullName, setFullName] = useState(userToEdit ? userToEdit.full_name : '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState<UserRole>(userToEdit ? userToEdit.role : 'editor');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Sync state if userToEdit changes
  const [prevUserToEditId, setPrevUserToEditId] = useState<string | undefined>(userToEdit?.id);
  if (userToEdit?.id !== prevUserToEditId) {
    setPrevUserToEditId(userToEdit?.id);
    setUsername(userToEdit ? userToEdit.username : '');
    setFullName(userToEdit ? userToEdit.full_name : '');
    setPassword('');
    setShowPassword(false);
    setRole(userToEdit ? userToEdit.role : 'editor');
    setErrorMessage(null);
  }

  if (!isOpen) return null;

  // Filter roles based on current user role hierarchy
  const currentLevel = ROLE_OPTIONS.find((r) => r.value === currentUserRole)?.level || 3;
  const availableRoles = ROLE_OPTIONS.filter((r) => r.level <= currentLevel).map((r) => ({
    value: r.value,
    label: r.label,
  }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!isEditing) {
      if (!username.trim()) {
        setErrorMessage('Username is required.');
        return;
      }
      if (!password || password.length < 6) {
        setErrorMessage('Password must be at least 6 characters.');
        return;
      }
    }

    setLoading(true);
    try {
      const res = await onSubmit({
        username: username.trim(),
        fullName: fullName.trim() || undefined,
        password: password || undefined,
        role,
      });

      if (!res.success) {
        setErrorMessage(res.error || 'Operation failed.');
      } else {
        onClose();
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="w-full max-w-md rounded-[var(--radius-lg)] border shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="flex items-center gap-2">
            <div
              className="w-7 h-7 rounded-[var(--radius-md)] flex items-center justify-center"
              style={{
                backgroundColor: 'var(--color-primary-subtle)',
                color: 'var(--color-primary)',
              }}
            >
              <FontAwesomeIcon icon={isEditing ? faUserPen : faUserPlus} className="w-3.5 h-3.5" />
            </div>
            <h3 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
              {isEditing ? `Edit Manager / User (@${userToEdit?.username})` : 'Create New Manager / User'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-[var(--radius-sm)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer"
          >
            <FontAwesomeIcon icon={faXmark} className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-4 space-y-3.5">
          {errorMessage && (
            <div
              className="p-2.5 rounded-[var(--radius-md)] text-xs border"
              style={{
                backgroundColor: 'rgba(239, 68, 68, 0.08)',
                borderColor: 'rgba(239, 68, 68, 0.25)',
                color: '#ef4444',
              }}
            >
              {errorMessage}
            </div>
          )}

          {/* Username Input */}
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
              Manager Username <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. manager_john"
              className="w-full text-xs px-3 py-2 border rounded-[var(--radius-md)] focus:outline-none focus:border-[var(--color-primary)]"
              style={{
                backgroundColor: 'var(--bg-app)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
          </div>

          {/* Full Name */}
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
              Full Name / Display Name
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. John Doe"
              className="w-full text-xs px-3 py-2 border rounded-[var(--radius-md)] focus:outline-none focus:border-[var(--color-primary)]"
              style={{
                backgroundColor: 'var(--bg-app)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
          </div>

          {/* Password (Required on create, optional password reset on edit) */}
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
              {isEditing ? 'Reset Password (Leave blank to keep unchanged)' : 'Login Password'} {!isEditing && <span className="text-red-500">*</span>}
            </label>
            <div className="relative flex items-center">
              <input
                type={showPassword ? 'text' : 'password'}
                required={!isEditing}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isEditing ? 'Enter new password to reset' : 'Min 6 characters'}
                className="w-full text-xs px-3 py-2 pr-9 border rounded-[var(--radius-md)] focus:outline-none focus:border-[var(--color-primary)]"
                style={{
                  backgroundColor: 'var(--bg-app)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2.5 p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                title={showPassword ? 'Hide password' : 'Show password'}
              >
                <FontAwesomeIcon icon={showPassword ? faEyeSlash : faEye} className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Role Dropdown */}
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
              Assigned Role <span className="text-red-500">*</span>
            </label>
            <CustomDropdown
              value={role}
              options={availableRoles}
              onChange={(val) => setRole(val as UserRole)}
              size="md"
              className="w-full"
            />
          </div>

          {/* Actions */}
          <div
            className="flex items-center justify-end gap-2 pt-3 border-t mt-4"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 border rounded-[var(--radius-md)] text-xs font-semibold cursor-pointer hover:bg-[var(--bg-surface-hover)]"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-1.5 rounded-[var(--radius-md)] text-xs font-bold text-white cursor-pointer hover:brightness-110 shadow-sm disabled:opacity-50"
              style={{ backgroundColor: 'var(--color-primary)' }}
            >
              {loading ? 'Saving...' : isEditing ? 'Update User' : 'Create User'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
