'use client';

import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Guest } from '@/types/crm';
import {
  getClientUserCredentialsAction,
  saveClientUserCredentialsAction,
} from '@/actions/auth';
import {
  SFIcon,
  sfKey,
  sfBuilding,
  sfCheckmarkCircleFill,
  sfArrowClockwise,
  sfPerson,
  sfLock,
  sfEye,
  sfEyeSlash,
  sfCheckmark,
  sfDocOnDoc,
  sfPencil,
} from '@/components/icons';

interface ClientUserCredentialsModalProps {
  isOpen: boolean;
  onClose: () => void;
  guest: Guest | null;
  companyName: string;
}

export default function ClientUserCredentialsModal({
  isOpen,
  onClose,
  guest,
  companyName,
}: ClientUserCredentialsModalProps) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [copiedField, setCopiedField] = useState<'username' | 'password' | 'all' | null>(null);

  const [exists, setExists] = useState(false);
  const [userId, setUserId] = useState<string | undefined>(undefined);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const targetCompany = companyName || guest?.company || guest?.name || '';

  // Load credentials when modal is opened
  useEffect(() => {
    if (!isOpen || !targetCompany) return;

    let isMounted = true;
    const timer = setTimeout(() => {
      setLoading(true);
      setErrorMessage('');
      setSuccessMessage('');
      setShowPassword(false);
    }, 0);

    getClientUserCredentialsAction(targetCompany)
      .then((res) => {
        if (!isMounted) return;
        if (res.error) {
          setErrorMessage(res.error);
        }

        setExists(res.exists);
        setUserId(res.userId);
        setUsername(res.username || '');
        setPassword(res.password || '');
        setEditUsername(res.username || '');
        setEditPassword(res.password || '');

        // If credentials do not exist yet, default to editing mode so user can set them up
        if (!res.exists) {
          setIsEditing(true);
        } else {
          setIsEditing(false);
        }
      })
      .catch((err) => {
        if (isMounted) {
          setErrorMessage(err?.message || 'Failed to fetch credentials.');
        }
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [isOpen, targetCompany]);

  const copyToClipboard = (text: string, type: 'username' | 'password' | 'all') => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedField(type);
    setTimeout(() => {
      setCopiedField(null);
    }, 2000);
  };

  const handleCopyAll = () => {
    const combined = password
      ? `Company: ${targetCompany}\nUsername: ${username}\nPassword: ${password}\nPortal URL: ${window.location.origin}/login`
      : `Company: ${targetCompany}\nUsername: ${username}\nPortal URL: ${window.location.origin}/login`;
    copyToClipboard(combined, 'all');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    const cleanUser = editUsername.trim().toLowerCase();
    const cleanPass = editPassword.trim();

    if (!cleanUser) {
      setErrorMessage('Username is required.');
      return;
    }

    if (!exists && !cleanPass) {
      setErrorMessage('Password is required for a new client login.');
      return;
    }

    if (cleanPass && cleanPass.length < 6) {
      setErrorMessage('Password must be at least 6 characters long.');
      return;
    }

    setSaving(true);
    try {
      const res = await saveClientUserCredentialsAction({
        companyName: targetCompany,
        username: cleanUser,
        password: cleanPass || undefined,
        userId,
        leadId: guest?.id,
      });

      if (!res.success) {
        setErrorMessage(res.error || 'Failed to save credentials.');
      } else {
        setExists(true);
        setUsername(res.username || cleanUser);
        if (res.password) {
          setPassword(res.password);
        }
        setUserId(res.userId);
        setIsEditing(false);
        setSuccessMessage('Client portal login credentials updated successfully!');
      }
    } catch (err: unknown) {
      setErrorMessage((err as Error)?.message || 'An unexpected error occurred.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md w-full bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-primary)]">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[var(--color-primary)]/10 text-[var(--color-primary)] flex items-center justify-center">
              <SFIcon icon={sfKey} className="w-4 h-4" />
            </div>
            <div>
              <DialogTitle className="font-semibold text-base text-[var(--text-primary)]">
                Client Portal Login
              </DialogTitle>
              <DialogDescription className="font-regular-12 text-[var(--text-muted)] mt-0.5">
                Manage credentials for client portal access
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Company indicator */}
        <div className="flex items-center gap-2 px-3 py-2 rounded-md bg-[var(--bg-surface-hover)] border border-[var(--border-subtle)]">
          <SFIcon icon={sfBuilding} className="w-3.5 h-3.5 text-[var(--text-muted)]" />
          <span className="font-medium-12 text-[var(--text-secondary)]">Company:</span>
          <span className="font-semibold text-xs text-[var(--text-primary)] truncate">
            {targetCompany}
          </span>
        </div>

        {/* Error / Success Messages */}
        {errorMessage && (
          <div className="px-3 py-2 rounded-md bg-rose-500/10 border border-rose-500/20 text-rose-500 font-medium-12">
            {errorMessage}
          </div>
        )}

        {successMessage && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-md bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 font-medium-12">
            <SFIcon icon={sfCheckmarkCircleFill} className="w-4 h-4" />
            <span>{successMessage}</span>
          </div>
        )}

        {/* Body */}
        {loading ? (
          <div className="py-8 flex flex-col items-center justify-center gap-2 text-[var(--text-muted)] font-regular-12">
            <SFIcon icon={sfArrowClockwise} className="w-5 h-5 animate-spin" />
            <span>Loading credentials...</span>
          </div>
        ) : isEditing ? (
          /* EDIT / CREATE MODE */
          <form onSubmit={handleSave} className="space-y-4 pt-1">
            <div className="space-y-1.5">
              <label className="font-medium-12 text-[var(--text-secondary)] flex items-center gap-1.5">
                <SFIcon icon={sfPerson} className="w-3 h-3 text-[var(--text-muted)]" />
                Username
              </label>
              <Input
                type="text"
                value={editUsername}
                onChange={(e) => setEditUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                placeholder="client_username"
                className="font-regular-13 bg-[var(--bg-surface)] border-[var(--border-subtle)] focus:border-[var(--color-primary)] text-[var(--text-primary)]"
                required
                autoFocus
              />
              <span className="text-[11px] text-[var(--text-muted)]">
                Will log in with username: <strong className="text-[var(--text-primary)]">{editUsername || 'username'}</strong>
              </span>
            </div>

            <div className="space-y-1.5">
              <label className="font-medium-12 text-[var(--text-secondary)] flex items-center gap-1.5">
                <SFIcon icon={sfLock} className="w-3 h-3 text-[var(--text-muted)]" />
                {exists ? 'New Password (leave blank to keep current)' : 'Password'}
              </label>
              <div className="relative">
                <Input
                  type={showPassword ? 'text' : 'password'}
                  value={editPassword}
                  onChange={(e) => setEditPassword(e.target.value)}
                  placeholder={exists ? '•••••••• (unchanged)' : 'Enter client password'}
                  className="font-regular-13 pr-10 bg-[var(--bg-surface)] border-[var(--border-subtle)] focus:border-[var(--color-primary)] text-[var(--text-primary)]"
                  required={!exists}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] p-1 cursor-pointer"
                  title={showPassword ? 'Hide password' : 'Show password'}
                >
                  <SFIcon icon={showPassword ? sfEyeSlash : sfEye} className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
              {exists && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setIsEditing(false);
                    setEditUsername(username);
                    setEditPassword(password);
                    setErrorMessage('');
                  }}
                  disabled={saving}
                  className="text-xs"
                >
                  Cancel
                </Button>
              )}
              <Button
                type="submit"
                disabled={saving}
                className="text-xs bg-[var(--color-primary)] hover:bg-[var(--color-primary)]/90 text-white flex items-center gap-1.5"
              >
                <SFIcon icon={sfCheckmark} className="w-3.5 h-3.5" />
                {exists ? 'Save Changes' : 'Create Client User'}
              </Button>
            </div>
          </form>
        ) : (
          /* VIEW MODE */
          <div className="space-y-4 pt-1">
            {/* Username Display */}
            <div className="space-y-1">
              <label className="font-medium-12 text-[var(--text-secondary)] flex items-center gap-1.5">
                <SFIcon icon={sfPerson} className="w-3 h-3 text-[var(--text-muted)]" />
                Username
              </label>
              <div className="flex items-center justify-between px-3 py-2 rounded-md bg-[var(--bg-surface-hover)] border border-[var(--border-subtle)]">
                <span className="font-mono text-xs text-[var(--text-primary)] select-all font-semibold">
                  {username || '—'}
                </span>
                <button
                  type="button"
                  onClick={() => copyToClipboard(username, 'username')}
                  className="p-1 text-[var(--text-muted)] hover:text-[var(--color-primary)] transition-colors cursor-pointer"
                  title="Copy username"
                >
                  <SFIcon icon={copiedField === 'username' ? sfCheckmark : sfDocOnDoc} className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Password Display */}
            <div className="space-y-1">
              <label className="font-medium-12 text-[var(--text-secondary)] flex items-center gap-1.5">
                <SFIcon icon={sfLock} className="w-3 h-3 text-[var(--text-muted)]" />
                Password
              </label>
              <div className="flex items-center justify-between px-3 py-2 rounded-md bg-[var(--bg-surface-hover)] border border-[var(--border-subtle)]">
                {password ? (
                  <span className="font-mono text-xs text-[var(--text-primary)] select-all">
                    {showPassword ? password : '••••••••••••'}
                  </span>
                ) : (
                  <span className="text-xs text-[var(--text-muted)]">
                    Not stored for safety. Use Edit Credentials to set a new one.
                  </span>
                )}
                <div className="flex items-center gap-1.5">
                  {password && (
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    <SFIcon icon={showPassword ? sfEyeSlash : sfEye} className="w-3.5 h-3.5" />
                  </button>
                  )}
                  {password && (
                    <button
                      type="button"
                      onClick={() => copyToClipboard(password, 'password')}
                      className="p-1 text-[var(--text-muted)] hover:text-[var(--color-primary)] transition-colors cursor-pointer"
                      title="Copy password"
                    >
                      <SFIcon icon={copiedField === 'password' ? sfCheckmark : sfDocOnDoc} className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Actions Footer */}
            <div className="flex items-center justify-between pt-3 border-t border-[var(--border-subtle)]">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCopyAll}
                className="text-xs flex items-center gap-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <SFIcon icon={copiedField === 'all' ? sfCheckmark : sfDocOnDoc} className="w-3.5 h-3.5" />
                {copiedField === 'all' ? 'Copied All!' : 'Copy Login Details'}
              </Button>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsEditing(true)}
                  className="text-xs flex items-center gap-1.5 bg-[var(--color-primary)]/10 text-[var(--color-primary)] border-[var(--color-primary)]/30 hover:bg-[var(--color-primary)]/20"
                >
                  <SFIcon icon={sfPencil} className="w-3 h-3" />
                  Edit Credentials
                </Button>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
