'use client';

import React, { useState, useTransition } from 'react';
import { UserRole } from '@/types/crm';
import {
  UserManagementItem,
  createUserAction,
  updateUserAction,
  deleteUserAction,
} from '@/actions/users';
import UserModal from './UserModal';
import ConfirmModal from '@/components/common/ConfirmModal';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faUserPlus,
  faTrashCan,
  faPenToSquare,
  faShieldHalved,
  faUserGroup,
  faMagnifyingGlass,
  faCircleCheck,
  faEye,
  faEyeSlash,
} from '@fortawesome/free-solid-svg-icons';

interface UserManagementViewProps {
  initialUsers: UserManagementItem[];
  currentUserRole: UserRole;
  currentUserId: string;
}

const ROLE_BADGES: Record<UserRole, { label: string; color: string; bg: string }> = {
  super_admin: { label: 'Super Admin', color: '#8b5cf6', bg: 'rgba(139, 92, 246, 0.12)' },
  agency_owner: { label: 'Agency Owner', color: 'var(--color-primary)', bg: 'var(--color-primary-subtle)' },
  manager: { label: 'Manager', color: '#0284c7', bg: 'rgba(2, 132, 199, 0.12)' },
  editor: { label: 'Manager', color: '#0284c7', bg: 'rgba(2, 132, 199, 0.12)' },
  client: { label: 'Client', color: '#64748b', bg: 'rgba(100, 116, 139, 0.12)' },
};

export default function UserManagementView({
  initialUsers,
  currentUserRole,
  currentUserId,
}: UserManagementViewProps) {
  const [users, setUsers] = useState<UserManagementItem[]>(initialUsers);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'editor' | 'manager' | 'agency_owner' | 'super_admin' | 'client'>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserManagementItem | null>(null);
  const [visiblePasswords, setVisiblePasswords] = useState<Record<string, boolean>>({});
  const [isPending, startTransition] = useTransition();

  // Confirmation modal state
  const [confirmConfig, setConfirmConfig] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    type?: 'danger' | 'warning' | 'info' | 'success';
    confirmText?: string;
    onConfirm?: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
  });

  const filteredUsers = users.filter((u) => {
    if (roleFilter !== 'all') {
      if ((roleFilter === 'editor' || roleFilter === 'manager') && (u.role === 'editor' || u.role === 'manager')) {
        // match
      } else if (u.role !== roleFilter) {
        return false;
      }
    }
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      u.username.toLowerCase().includes(q) ||
      u.full_name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.role.toLowerCase().includes(q)
    );
  });

  const handleCreateOrUpdate = async (data: {
    username: string;
    password?: string;
    fullName?: string;
    role: UserRole;
  }) => {
    if (editingUser) {
      const res = await updateUserAction({
        userId: editingUser.id,
        username: data.username,
        fullName: data.fullName,
        password: data.password,
        role: data.role,
      });
      if (res.success) {
        setUsers((prev) =>
          prev.map((u) =>
            u.id === editingUser.id
              ? {
                  ...u,
                  username: data.username.trim(),
                  full_name: data.fullName || u.full_name,
                  password: data.password || u.password,
                  role: data.role,
                  can_direct_publish: data.role === 'super_admin' || data.role === 'agency_owner',
                }
              : u
          )
        );
      }
      return res;
    } else {
      const res = await createUserAction({
        username: data.username,
        password: data.password!,
        fullName: data.fullName,
        role: data.role,
      });
      if (res.success && res.user) {
        setUsers((prev) => [res.user!, ...prev]);
      }
      return res;
    }
  };

  const handleDeleteUser = (user: UserManagementItem) => {
    if (user.id === currentUserId) {
      setConfirmConfig({
        isOpen: true,
        title: 'Action Prohibited',
        message: 'You cannot delete your own logged-in account.',
        type: 'warning',
      });
      return;
    }

    setConfirmConfig({
      isOpen: true,
      title: `Remove User (@${user.username})`,
      message: `Are you sure you want to remove ${user.full_name || user.username}? They will immediately lose access to this workspace.`,
      type: 'danger',
      confirmText: 'Delete User',
      onConfirm: () => {
        setUsers((prev) => prev.filter((u) => u.id !== user.id));
        startTransition(async () => {
          const res = await deleteUserAction(user.id);
          if (!res.success) {
            setConfirmConfig({
              isOpen: true,
              title: 'Delete Failed',
              message: res.error || 'Could not delete user.',
              type: 'danger',
            });
          }
        });
      },
    });
  };

  return (
    <div className="space-y-4 w-full min-w-0">
      {/* 1. Header Banner */}
      <div
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 border rounded-[var(--radius-lg)]"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-[var(--radius-md)] flex items-center justify-center flex-none"
            style={{
              backgroundColor: 'var(--color-primary-subtle)',
              color: 'var(--color-primary)',
            }}
          >
            <FontAwesomeIcon icon={faShieldHalved} className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
              Team & User Management
            </h2>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Manage agency team members, credentials, and access roles.
            </p>
          </div>
        </div>

        {/* Action button */}
        <button
          type="button"
          onClick={() => {
            setEditingUser(null);
            setIsModalOpen(true);
          }}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-[var(--radius-md)] text-xs font-bold text-white cursor-pointer hover:brightness-110 shadow-sm transition-all flex-none"
          style={{ backgroundColor: 'var(--color-primary)' }}
        >
          <FontAwesomeIcon icon={faUserPlus} className="w-3.5 h-3.5" />
          <span>Add User</span>
        </button>
      </div>

      {/* 2. Search & Stats Bar */}
      <div
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-2.5 border rounded-[var(--radius-lg)]"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="flex items-center gap-2">
          <div
            className="h-8 flex items-center px-2.5 border rounded-[var(--radius-md)] w-full sm:w-64"
            style={{
              backgroundColor: 'var(--bg-app)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <FontAwesomeIcon icon={faMagnifyingGlass} className="w-3 h-3 mr-1.5 text-[var(--text-muted)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search users..."
              className="bg-transparent text-xs focus:outline-none w-full"
              style={{ color: 'var(--text-primary)' }}
            />
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setRoleFilter('all')}
              className={`px-2.5 py-1 rounded-[var(--radius-sm)] text-[11px] font-semibold transition-all cursor-pointer ${
                roleFilter === 'all'
                  ? 'bg-[var(--color-primary-subtle)] text-[var(--color-primary)] font-bold'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]'
              }`}
            >
              All ({users.length})
            </button>
            <button
              type="button"
              onClick={() => setRoleFilter('editor')}
              className={`px-2.5 py-1 rounded-[var(--radius-sm)] text-[11px] font-semibold transition-all cursor-pointer ${
                roleFilter === 'editor' || roleFilter === 'manager'
                  ? 'bg-[var(--color-primary-subtle)] text-[var(--color-primary)] font-bold'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]'
              }`}
            >
              Managers ({users.filter((u) => u.role === 'editor' || u.role === 'manager').length})
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-muted)]">
          <FontAwesomeIcon icon={faUserGroup} className="w-3.5 h-3.5 text-[var(--color-primary)]" />
          <span>{filteredUsers.length} Total Users</span>
        </div>
      </div>

      {/* 3. Users Table */}
      <div
        className="border rounded-[var(--radius-lg)] overflow-hidden shadow-xs"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="w-full overflow-x-auto">
          <table className="w-full text-left border-collapse table-fixed" style={{ fontSize: 'clamp(10px, 0.7vw + 3px, 12px)' }}>
            <thead>
              <tr
                className="border-b"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-muted)',
                }}
              >
                <th className="py-2.5 px-3 font-bold w-[22%]">Username</th>
                <th className="py-2.5 px-3 font-bold w-[22%]">Display Name</th>
                <th className="py-2.5 px-3 font-bold w-[18%]">Password</th>
                <th className="py-2.5 px-3 font-bold w-[12%]">Role</th>
                <th className="py-2.5 px-3 font-bold w-[12%]">Permissions</th>
                <th className="py-2.5 px-3 font-bold w-[8%] hidden md:table-cell">Created</th>
                <th className="py-2.5 px-3 font-bold w-[6%] text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center" style={{ color: 'var(--text-muted)' }}>
                    No users found matching your search.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((user) => {
                  const roleConfig = ROLE_BADGES[user.role] || ROLE_BADGES.editor;
                  const isSelf = user.id === currentUserId;
                  const isPwdVisible = Boolean(visiblePasswords[user.id]);

                  return (
                    <tr
                      key={user.id}
                      className="transition-colors hover:bg-[var(--bg-surface-hover)]"
                    >
                      {/* Username */}
                      <td className="py-2.5 px-3 truncate">
                        <div className="flex items-center gap-1.5 font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                          <span className="truncate">@{user.username}</span>
                          {isSelf && (
                            <span className="text-[9px] px-1.5 py-0.2 rounded font-semibold bg-[var(--color-primary-subtle)] text-[var(--color-primary)] flex-none">
                              You
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Display Name */}
                      <td className="py-2.5 px-3 text-[var(--text-secondary)] font-medium truncate">
                        <span className="truncate block">{user.full_name || '—'}</span>
                      </td>

                      {/* Password with Eye Toggle */}
                      <td className="py-2.5 px-3 font-mono text-[11px] text-[var(--text-secondary)]">
                        <div className="inline-flex items-center justify-between gap-1.5 px-2 py-0.5 rounded-[var(--radius-sm)] border w-36 max-w-full" style={{ backgroundColor: 'var(--bg-app)', borderColor: 'var(--border-subtle)' }}>
                          <span className="truncate tracking-wider">
                            {isPwdVisible
                              ? (user.password || '••••••••')
                              : '••••••••'}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setVisiblePasswords((prev) => ({
                                ...prev,
                                [user.id]: !prev[user.id],
                              }))
                            }
                            className="p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer flex-none"
                            title={isPwdVisible ? 'Hide password' : 'Show password'}
                          >
                            <FontAwesomeIcon icon={isPwdVisible ? faEyeSlash : faEye} className="w-2.5 h-2.5" />
                          </button>
                        </div>
                      </td>

                      {/* Role Pill */}
                      <td className="py-2.5 px-3">
                        <span
                          className="px-2 py-0.5 rounded-[var(--radius-sm)] text-[10.5px] font-bold inline-flex items-center whitespace-nowrap"
                          style={{
                            backgroundColor: roleConfig.bg,
                            color: roleConfig.color,
                          }}
                        >
                          {roleConfig.label}
                        </span>
                      </td>

                      {/* Direct Publish Permission */}
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className="text-[11px] text-[var(--text-secondary)] font-medium flex items-center gap-1">
                          <FontAwesomeIcon
                            icon={faCircleCheck}
                            className={`w-3 h-3 ${user.can_direct_publish ? 'text-emerald-500' : 'text-[var(--text-muted)]'}`}
                          />
                          <span>{user.can_direct_publish ? 'Direct Publish' : 'Draft / Request'}</span>
                        </span>
                      </td>

                      {/* Created Date */}
                      <td className="py-2.5 px-3 text-[var(--text-muted)] text-[11px] hidden md:table-cell whitespace-nowrap" suppressHydrationWarning>
                        {user.created_at
                          ? new Date(user.created_at).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            })
                          : '—'}
                      </td>

                      {/* Actions */}
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingUser(user);
                              setIsModalOpen(true);
                            }}
                            className="p-1.5 rounded-[var(--radius-sm)] transition-colors cursor-pointer text-[var(--text-muted)] hover:text-[var(--color-primary)] hover:bg-[var(--color-primary-subtle)]"
                            title="Edit Role / Name"
                          >
                            <FontAwesomeIcon icon={faPenToSquare} className="w-3 h-3" />
                          </button>

                          {!isSelf && (
                            <button
                              type="button"
                              onClick={() => handleDeleteUser(user)}
                              className="p-1.5 rounded-[var(--radius-sm)] transition-colors cursor-pointer text-[var(--text-muted)] hover:text-red-500 hover:bg-red-500/10"
                              title="Delete User"
                            >
                              <FontAwesomeIcon icon={faTrashCan} className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* User Create / Edit Modal */}
      {isModalOpen && (
        <UserModal
          key={editingUser ? `edit-${editingUser.id}` : 'create-new'}
          isOpen={isModalOpen}
          currentUserRole={currentUserRole}
          userToEdit={editingUser}
          onClose={() => {
            setIsModalOpen(false);
            setEditingUser(null);
          }}
          onSubmit={handleCreateOrUpdate}
        />
      )}

      {/* Confirmation Dialog Modal */}
      <ConfirmModal
        isOpen={confirmConfig.isOpen}
        onClose={() => setConfirmConfig((prev) => ({ ...prev, isOpen: false }))}
        title={confirmConfig.title}
        message={confirmConfig.message}
        type={confirmConfig.type}
        confirmText={confirmConfig.confirmText}
        onConfirm={confirmConfig.onConfirm}
      />
    </div>
  );
}
