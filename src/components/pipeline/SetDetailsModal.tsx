'use client';

import React, { useState, useEffect, useRef } from 'react';
import { LeadSet } from '@/types/crm';
import { getAgencyEditorsAction, getCurrentUserProfileAction } from '@/actions/guests';
import {
  SFIcon,
  sfFolder,
  sfXmark,
  sfPencil,
  sfPerson,
  sfPersonBadgePlus,
  sfChevronDown,
  sfLock,
  sfNumber,
  sfFolderFill,
  sfCalendar,
  sfClock,
  sfTrash,
  sfCheckmark,
  sfExclamationmarkWarninglightFill,
} from '@/components/icons';

interface SetDetailsModalProps {
  isOpen: boolean;
  set: LeadSet | null;
  leadCount: number;
  currentUserId?: string;
  currentUserName?: string;
  currentUserRole?: string;
  usersList?: { id: string; name: string }[];
  onClose: () => void;
  onUpdate: (
    setId: string,
    updates: { setName?: string; creatorName?: string; allowedUserIds?: string[] }
  ) => Promise<void>;
  onDelete: (setId: string) => Promise<void>;
}

export default function SetDetailsModal({
  isOpen,
  set,
  leadCount,
  currentUserId: propUserId,
  currentUserName: propUserName,
  currentUserRole = 'agency_owner',
  usersList: propUsersList,
  onClose,
  onUpdate,
  onDelete,
}: SetDetailsModalProps) {
  const [setName, setSetName] = useState(set ? (set.set_name || `Set #${set.set_number}`) : '');
  const [creatorName, setCreatorName] = useState(set ? (set.creator_name || '') : '');
  const [allowedUserIds, setAllowedUserIds] = useState<string[]>(set?.allowed_user_ids || []);
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(false);

  // Access control state
  const [users, setUsers] = useState<{ id: string; name: string }[]>(propUsersList || []);
  const [currentUserId, setCurrentUserId] = useState<string>(propUserId || '');
  const [currentUserName, setCurrentUserName] = useState<string>(propUserName || '');
  const [isAccessDropdownOpen, setIsAccessDropdownOpen] = useState(false);
  const accessDropdownRef = useRef<HTMLDivElement>(null);

  // Sync state if set prop changes
  const [prevSet, setPrevSet] = useState<LeadSet | null>(set);
  if (set !== prevSet) {
    setPrevSet(set);
    if (set) {
      setSetName(set.set_name || `Set #${set.set_number}`);
      setCreatorName(set.creator_name || '');
      setAllowedUserIds(set.allowed_user_ids || []);
      setIsEditing(false);
      setIsAccessDropdownOpen(false);
    }
  }

  // Fetch users & current user if not provided via props
  useEffect(() => {
    if (!isOpen) return;

    if (!propUsersList || propUsersList.length === 0) {
      getAgencyEditorsAction().then((fetched) => {
        if (fetched && fetched.length > 0) {
          setUsers(fetched);
        }
      });
    }

    if (!propUserId) {
      getCurrentUserProfileAction().then((profile) => {
        if (profile) {
          setCurrentUserId(profile.id);
          setCurrentUserName(profile.full_name || '');
        }
      });
    }
  }, [isOpen, propUsersList, propUserId]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (accessDropdownRef.current && !accessDropdownRef.current.contains(event.target as Node)) {
        setIsAccessDropdownOpen(false);
      }
    };
    if (isAccessDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isAccessDropdownOpen]);

  if (!isOpen || !set) return null;

  // Ownership: user who created this specific set (or super_admin)
  const isOwner =
    currentUserRole === 'super_admin' ||
    (Boolean(set.created_by && currentUserId) && set.created_by === currentUserId) ||
    (Boolean(currentUserName && set.creator_name) && Boolean(currentUserName) && set.creator_name?.trim().toLowerCase() === currentUserName?.trim().toLowerCase());

  // Edit permissions: owner or explicitly granted in allowed_user_ids
  const hasAccess =
    isOwner ||
    (currentUserId ? (set.allowed_user_ids || []).includes(currentUserId) : false);

  // Filter out the owner's own account from the selection list
  const eligibleUsers = users.filter((u) => {
    if (currentUserId && u.id === currentUserId) return false;
    if (currentUserName && u.name?.trim().toLowerCase() === currentUserName.trim().toLowerCase()) return false;
    return true;
  });

  const handleToggleUserAccess = (userId: string) => {
    setAllowedUserIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!setName.trim()) return;

    setLoading(true);
    try {
      await onUpdate(set.id, {
        setName: setName.trim(),
        creatorName: creatorName.trim() || undefined,
        allowedUserIds: allowedUserIds,
      });
      setIsEditing(false);
      setIsAccessDropdownOpen(false);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveAccessOnly = async () => {
    setLoading(true);
    try {
      await onUpdate(set.id, {
        allowedUserIds: allowedUserIds,
      });
      setIsAccessDropdownOpen(false);
    } finally {
      setLoading(false);
    }
  };

  const formattedCreatedDate = set.created_at
    ? new Date(set.created_at).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : 'Unknown';

  const formattedUpdatedDate = set.updated_at
    ? new Date(set.updated_at).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : null;

  return (
    <div className="amp-modal-scrim fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs overflow-y-auto">
      <div
        className="amp-modal w-full max-w-md my-auto rounded-[var(--radius-lg)] border shadow-xl animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[90vh]"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {/* Header */}
        <div
          className="amp-modal-head flex items-center justify-between p-4 border-b shrink-0"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-2.5">
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center"
              style={{ backgroundColor: 'var(--color-primary-subtle)', color: 'var(--color-primary)' }}
            >
              <SFIcon icon={sfFolder} className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                Set Details & Settings
              </h2>
              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                View metadata and manage this lead group
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <SFIcon icon={sfXmark} className="w-4 h-4" />
          </button>
        </div>

        {/* Access Warning banner if View-Only */}
        {!hasAccess && (
          <div className="px-4 py-2 bg-amber-500/10 border-b border-amber-500/20 text-amber-500 text-xs flex items-center gap-2">
            <SFIcon icon={sfExclamationmarkWarninglightFill} className="w-3.5 h-3.5 text-amber-500" />
            <span>View Only • You do not have permission to edit or delete this set.</span>
          </div>
        )}

        {/* Body Content */}
        <form onSubmit={handleSave} className="p-4 space-y-3.5">
          {/* Set Name (Editable or Readonly) */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                Set Name
              </label>
              {!isEditing && hasAccess && (
                <button
                  type="button"
                  onClick={() => setIsEditing(true)}
                  className="text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                  style={{ color: 'var(--color-primary)' }}
                >
                  <SFIcon icon={sfPencil} className="w-3 h-3" />
                  <span>Rename</span>
                </button>
              )}
            </div>

            {isEditing && hasAccess ? (
              <input
                type="text"
                value={setName}
                onChange={(e) => setSetName(e.target.value)}
                required
                className="w-full text-xs px-3 py-2 border rounded-[var(--radius-md)] focus:outline-none focus:ring-1"
                style={{
                  backgroundColor: 'var(--bg-app)',
                  borderColor: 'var(--color-primary)',
                  color: 'var(--text-primary)',
                }}
              />
            ) : (
              <div
                className="p-2.5 border rounded-[var(--radius-md)] text-xs font-bold"
                style={{
                  backgroundColor: 'var(--bg-app)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                {set.set_name || `Set #${set.set_number}`}
              </div>
            )}
          </div>

          {/* Creator Name (Editable or Readonly) */}
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
              Created By
            </label>
            {isEditing && hasAccess ? (
              <input
                type="text"
                value={creatorName}
                onChange={(e) => setCreatorName(e.target.value)}
                placeholder="Enter creator name"
                className="w-full text-xs px-3 py-2 border rounded-[var(--radius-md)] focus:outline-none focus:ring-1"
                style={{
                  backgroundColor: 'var(--bg-app)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
            ) : (
              <div
                className="p-2.5 border rounded-[var(--radius-md)] text-xs flex items-center gap-2"
                style={{
                  backgroundColor: 'var(--bg-app)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <SFIcon icon={sfPerson} className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                <span className="font-medium text-[var(--text-primary)]">
                  {set.creator_name || 'Admin / Unspecified'}
                </span>
              </div>
            )}
          </div>

          {/* Give Access section (For Owner) */}
          {isOwner && (
            <div className="p-3 border rounded-[var(--radius-md)] space-y-2.5" style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border-subtle)' }} ref={accessDropdownRef}>
              <div className="flex items-center justify-between">
                <div>
                  <label className="text-xs font-semibold block" style={{ color: 'var(--text-primary)' }}>
                    Access Control
                  </label>
                  <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                    {allowedUserIds.length === 0
                      ? 'Private • Only you and admins can edit this set'
                      : `${allowedUserIds.length} team member(s) granted edit access`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAccessDropdownOpen(!isAccessDropdownOpen)}
                  className="text-xs font-semibold flex items-center gap-1.5 px-2.5 py-1 rounded-[var(--radius-sm)] cursor-pointer transition-colors border"
                  style={{
                    color: 'var(--color-primary)',
                    backgroundColor: 'var(--color-primary-subtle)',
                    borderColor: 'var(--color-primary)',
                  }}
                >
                  <SFIcon icon={sfPersonBadgePlus} className="w-3.5 h-3.5" />
                  <span>{isAccessDropdownOpen ? 'Done' : 'Manage Access'}</span>
                  <SFIcon icon={sfChevronDown} className={`w-3 h-3 transition-transform duration-150 ${isAccessDropdownOpen ? 'rotate-180' : ''}`} />
                </button>
              </div>

              {/* Shared users pills */}
              {allowedUserIds.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1 border-t border-[var(--border-subtle)]">
                  {allowedUserIds.map((uid) => {
                    const userObj = users.find((u) => u.id === uid);
                    const displayName = userObj?.name || 'User ' + uid.slice(0, 6);
                    return (
                      <span
                        key={uid}
                        className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        <span>{displayName}</span>
                        {isAccessDropdownOpen && (
                          <button
                            type="button"
                            onClick={() => handleToggleUserAccess(uid)}
                            className="text-[var(--text-muted)] hover:text-rose-500 ml-0.5 cursor-pointer"
                            title="Remove access"
                          >
                            ×
                          </button>
                        )}
                      </span>
                    );
                  })}
                </div>
              )}

              {/* Multi-select Dropdown (Inline expandable, never cut off!) */}
              {isAccessDropdownOpen && (
                <div
                  className="p-3 border rounded-[var(--radius-md)] space-y-2 mt-2"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-center justify-between pb-1.5 border-b border-[var(--border-subtle)]">
                    <span className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                      Select team members:
                    </span>
                    <span className="text-[10px] font-semibold text-[var(--color-primary)]">
                      {allowedUserIds.length} granted access
                    </span>
                  </div>

                  <div className="max-h-48 overflow-y-auto space-y-1 pr-1">
                    {eligibleUsers.length === 0 ? (
                      <p className="text-xs text-[var(--text-muted)] italic py-2">No other team members found.</p>
                    ) : (
                      eligibleUsers.map((u) => {
                        const isChecked = allowedUserIds.includes(u.id);
                        return (
                          <label
                            key={u.id}
                            className={`flex items-center gap-2.5 p-2 rounded cursor-pointer text-xs transition-colors border ${
                              isChecked
                                ? 'bg-[var(--color-primary-subtle)] border-[var(--color-primary)]'
                                : 'hover:bg-[var(--bg-app)] border-transparent'
                            }`}
                            style={{ color: 'var(--text-primary)' }}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => handleToggleUserAccess(u.id)}
                              className="w-4 h-4 rounded text-[var(--color-primary)] focus:ring-0 cursor-pointer"
                            />
                            <div className="flex-1 min-w-0">
                              <div className="font-medium truncate">{u.name}</div>
                            </div>
                            <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                              isChecked
                                ? 'bg-emerald-500/10 text-emerald-600'
                                : 'text-[var(--text-muted)]'
                            }`}>
                              {isChecked ? 'Can Edit' : 'No Access'}
                            </span>
                          </label>
                        );
                      })
                    )}
                  </div>

                  <div className="pt-2 border-t flex justify-end gap-2" style={{ borderColor: 'var(--border-subtle)' }}>
                    <button
                      type="button"
                      onClick={() => setIsAccessDropdownOpen(false)}
                      className="px-3 py-1.5 text-xs rounded border hover:bg-[var(--bg-app)] cursor-pointer"
                      style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
                    >
                      Done
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveAccessOnly}
                      disabled={loading}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded bg-[var(--color-primary)] text-white font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer shadow-xs"
                    >
                      <SFIcon icon={sfCheckmark} className="w-3.5 h-3.5" />
                      <span>{loading ? 'Saving Access...' : 'Save Access Now'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Access section (For Non-Owners) */}
          {!isOwner && (
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                Who Has Access
              </label>
              <div
                className="p-2.5 border rounded-[var(--radius-md)] text-xs space-y-2"
                style={{
                  backgroundColor: 'var(--bg-app)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <SFIcon icon={sfLock} className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                    <span className="text-[11px]">
                      {allowedUserIds.length === 0
                        ? 'Owner only'
                        : `${allowedUserIds.length} team member(s) granted edit access`}
                    </span>
                  </span>
                  {hasAccess && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-500 font-semibold border border-emerald-500/20">
                      You Can Edit
                    </span>
                  )}
                </div>

                {allowedUserIds.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1 border-t border-[var(--border-subtle)]">
                    {allowedUserIds.map((uid) => {
                      const isMe = currentUserId && uid === currentUserId;
                      const userObj = users.find((u) => u.id === uid);
                      const displayName = isMe
                        ? `${userObj?.name || 'You'} (You)`
                        : userObj?.name || 'User ' + uid.slice(0, 6);

                      return (
                        <span
                          key={uid}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium border ${
                            isMe
                              ? 'bg-[var(--color-primary-subtle)] border-[var(--color-primary)] text-[var(--color-primary)]'
                              : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-primary)]'
                          }`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${isMe ? 'bg-[var(--color-primary)]' : 'bg-emerald-500'}`} />
                          <span>{displayName}</span>
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Metadata Grid */}
          <div
            className="p-3 border rounded-[var(--radius-md)] text-[11px] space-y-2.5"
            style={{
              backgroundColor: 'var(--bg-app)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[var(--text-muted)]">
                <SFIcon icon={sfNumber} className="w-3.5 h-3.5" />
                <span>Set Number</span>
              </span>
              <span className="font-bold text-[var(--text-primary)]">#{set.set_number}</span>
            </div>

            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[var(--text-muted)]">
                <SFIcon icon={sfFolderFill} className="w-3.5 h-3.5" />
                <span>Total Leads</span>
              </span>
              <span className="font-bold px-2 py-0.5 rounded bg-[var(--color-primary-subtle)] text-[var(--color-primary)]">
                {leadCount} Leads
              </span>
            </div>

            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[var(--text-muted)]">
                <SFIcon icon={sfCalendar} className="w-3.5 h-3.5" />
                <span>Date Created</span>
              </span>
              <span className="font-medium text-[var(--text-primary)]">{formattedCreatedDate}</span>
            </div>

            {formattedUpdatedDate && (
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[var(--text-muted)]">
                  <SFIcon icon={sfClock} className="w-3.5 h-3.5" />
                  <span>Last Modified</span>
                </span>
                <span className="font-medium text-[var(--text-primary)]">{formattedUpdatedDate}</span>
              </div>
            )}
          </div>

          {/* Bottom Action Footer */}
          <div
            className="flex items-center justify-between pt-3 border-t"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            {isOwner ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onDelete(set.id);
                }}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-[var(--radius-md)] text-xs font-semibold cursor-pointer transition-colors border hover:bg-[var(--bg-surface-hover)]"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                  backgroundColor: 'var(--bg-app)',
                }}
              >
                <SFIcon icon={sfTrash} className="w-3.5 h-3.5 text-rose-500" />
                <span>Delete Set</span>
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              {isEditing ? (
                <>
                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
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
                    className="flex items-center gap-1 px-3 py-1.5 rounded-[var(--radius-md)] text-xs font-semibold text-white cursor-pointer hover:opacity-90 disabled:opacity-50"
                    style={{ backgroundColor: 'var(--color-primary)' }}
                  >
                    <SFIcon icon={sfCheckmark} className="w-3.5 h-3.5" />
                    <span>{loading ? 'Saving...' : 'Save Changes'}</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-1.5 border rounded-[var(--radius-md)] text-xs font-semibold cursor-pointer hover:bg-[var(--bg-surface-hover)]"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  Close
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

