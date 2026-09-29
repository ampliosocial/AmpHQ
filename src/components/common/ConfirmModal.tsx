'use client';

import React from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faTriangleExclamation,
  faTrashCan,
  faCircleInfo,
  faCircleCheck,
  faXmark,
} from '@fortawesome/free-solid-svg-icons';

export interface ConfirmModalAction {
  label: string;
  onClick: () => void;
  variant?: 'primary' | 'danger' | 'secondary';
}

interface ConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  message: string;
  type?: 'danger' | 'warning' | 'info' | 'success';
  confirmText?: string;
  cancelText?: string;
  onConfirm?: () => void;
  actions?: ConfirmModalAction[];
}

export default function ConfirmModal({
  isOpen,
  onClose,
  title,
  message,
  type = 'danger',
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  onConfirm,
  actions,
}: ConfirmModalProps) {
  if (!isOpen) return null;

  const getIcon = () => {
    switch (type) {
      case 'danger':
        return { icon: faTrashCan, color: '#ef4444', bg: 'rgba(239, 68, 68, 0.1)' };
      case 'warning':
        return { icon: faTriangleExclamation, color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.1)' };
      case 'success':
        return { icon: faCircleCheck, color: '#10b981', bg: 'rgba(16, 185, 129, 0.1)' };
      case 'info':
      default:
        return { icon: faCircleInfo, color: 'var(--color-primary)', bg: 'var(--color-primary-subtle)' };
    }
  };

  const iconConfig = getIcon();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="w-full max-w-md rounded-[var(--radius-lg)] border shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between p-4 pb-2">
          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 rounded-full flex items-center justify-center flex-none"
              style={{
                backgroundColor: iconConfig.bg,
                color: iconConfig.color,
              }}
            >
              <FontAwesomeIcon icon={iconConfig.icon} className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                {title}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-[var(--radius-sm)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer"
          >
            <FontAwesomeIcon icon={faXmark} className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="px-4 py-2">
          <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            {message}
          </p>
        </div>

        {/* Modal Actions */}
        <div
          className="flex items-center justify-end gap-2 p-4 pt-3 border-t mt-2"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-app)',
          }}
        >
          {actions ? (
            actions.map((act, i) => (
              <button
                key={i}
                type="button"
                onClick={() => {
                  act.onClick();
                  onClose();
                }}
                className={`px-3 py-1.5 rounded-[var(--radius-md)] text-xs font-semibold cursor-pointer transition-all ${
                  act.variant === 'danger'
                    ? 'bg-red-600 text-white hover:bg-red-700 shadow-sm'
                    : act.variant === 'primary'
                      ? 'bg-[var(--color-primary)] text-white hover:brightness-110 shadow-sm'
                      : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]'
                }`}
              >
                {act.label}
              </button>
            ))
          ) : (
            <>
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 border rounded-[var(--radius-md)] text-xs font-semibold cursor-pointer transition-colors hover:bg-[var(--bg-surface-hover)]"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-secondary)',
                }}
              >
                {cancelText}
              </button>
              {onConfirm && (
                <button
                  type="button"
                  onClick={() => {
                    onConfirm();
                    onClose();
                  }}
                  className={`px-3.5 py-1.5 rounded-[var(--radius-md)] text-xs font-bold cursor-pointer transition-all shadow-sm ${
                    type === 'danger'
                      ? 'bg-red-600 text-white hover:bg-red-700'
                      : 'bg-[var(--color-primary)] text-white hover:brightness-110'
                  }`}
                >
                  {confirmText}
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
