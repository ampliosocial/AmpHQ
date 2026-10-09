'use client';

import React, { useState } from 'react';
import { Guest } from '@/types/crm';
import { BRAND_COLORS, sanitizeUrlValue } from '@/lib/constants';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faCopy,
  faCheck,
  faGlobe,
} from '@fortawesome/free-solid-svg-icons';
import { faYoutube, faLinkedin } from '@fortawesome/free-brands-svg-icons';

interface PeopleTableRowProps {
  guest: Guest;
  rowIndex?: number;
  isSelected: boolean;
  canManageLeads: boolean;
  onSelectOne: (id: string, isShiftKey?: boolean) => void;
  onUpdateField: (guestId: string, field: keyof Guest, value: unknown) => void;
  onEditEmails?: (guest: Guest) => void;
}

function PeopleTableRowComponent({
  guest,
  rowIndex,
  isSelected,
  canManageLeads,
  onSelectOne,
  onUpdateField,
  onEditEmails,
}: PeopleTableRowProps) {
  const [copiedEmail, setCopiedEmail] = useState(false);

  const getSafeUrl = (raw?: string | null) => {
    const clean = sanitizeUrlValue(raw);
    if (!clean) return '';
    return clean.startsWith('http://') || clean.startsWith('https://') ? clean : `https://${clean}`;
  };

  const ytUrl = getSafeUrl(guest.youtube);
  const liUrl = getSafeUrl(guest.linkedin);
  const webUrl = getSafeUrl(guest.website);

  const emailCount = guest.email
    ? guest.email.split(',').map((e) => e.trim()).filter(Boolean).length
    : 0;

  return (
    <tr
      className="transition-colors hover:bg-[var(--bg-surface-hover)]"
      style={{
        backgroundColor: isSelected ? 'var(--color-row-selected)' : 'transparent',
      }}
    >
      {/* Select Checkbox */}
      <td className="py-1.5 px-1 sm:px-2 w-8 sm:w-10 text-center align-middle">
        <div className="flex items-center justify-center">
          <input
            type="checkbox"
            checked={isSelected}
            onClick={(e) => {
              e.stopPropagation();
              onSelectOne(guest.id, e.shiftKey);
            }}
            onChange={() => {}}
            className="custom-checkbox"
          />
        </div>
      </td>

      {/* Serial Number */}
      <td className="py-1.5 px-1 sm:px-2 text-center align-middle whitespace-nowrap">
        <span className="text-[11px] font-medium text-[var(--text-muted)]">
          {rowIndex ?? '—'}
        </span>
      </td>

      {/* 1. Company */}
      <td className="py-1.5 px-1 sm:px-2">
        <div
          className="text-[var(--text-secondary)] font-medium leading-tight truncate"
          style={{
            fontSize: 'clamp(9.5px, 0.2vw + 7.5px, 11.5px)',
            maxWidth: 'clamp(80px, 10vw, 140px)',
          }}
          title={guest.company || ''}
        >
          {guest.company || '—'}
        </div>
      </td>

      {/* 2. Name */}
      <td className="py-1.5 px-1 sm:px-2">
        <div
          className="font-bold text-[var(--text-primary)] leading-tight truncate"
          style={{
            fontSize: 'clamp(10px, 0.25vw + 7.5px, 12px)',
            maxWidth: 'clamp(80px, 10vw, 140px)',
          }}
          title={guest.name}
        >
          {guest.name || '—'}
        </div>
      </td>

      {/* 3. Designation */}
      <td className="py-1.5 px-1 sm:px-2">
        <div
          className="text-[var(--text-secondary)] font-medium leading-tight truncate"
          style={{
            fontSize: 'clamp(9px, 0.2vw + 7px, 11px)',
            maxWidth: 'clamp(70px, 9vw, 130px)',
          }}
          title={guest.role || ''}
        >
          {guest.role || '—'}
        </div>
      </td>

      {/* 4. Social */}
      <td className="py-1.5 px-1 sm:px-2">
        <div className="flex items-center gap-1 w-auto">
          <div className="w-4 h-4 sm:w-5 sm:h-5 flex items-center justify-center flex-none">
            {liUrl ? (
              <a
                href={liUrl}
                target="_blank"
                rel="noreferrer"
                title="LinkedIn Profile"
                className="w-4 h-4 sm:w-5 sm:h-5 flex items-center justify-center rounded hover:bg-[var(--bg-surface-hover)] transition-colors"
                style={{ color: BRAND_COLORS.linkedin }}
              >
                <FontAwesomeIcon icon={faLinkedin} className="w-2.5 sm:w-3.5 h-2.5 sm:h-3.5" />
              </a>
            ) : null}
          </div>

          <div className="w-4 h-4 sm:w-5 sm:h-5 flex items-center justify-center flex-none">
            {ytUrl ? (
              <a
                href={ytUrl}
                target="_blank"
                rel="noreferrer"
                title="YouTube Channel"
                className="w-4 h-4 sm:w-5 sm:h-5 flex items-center justify-center rounded hover:bg-[var(--bg-surface-hover)] transition-colors"
                style={{ color: BRAND_COLORS.youtube }}
              >
                <FontAwesomeIcon icon={faYoutube} className="w-2.5 sm:w-3.5 h-2.5 sm:h-3.5" />
              </a>
            ) : null}
          </div>

          <div className="w-4 h-4 sm:w-5 sm:h-5 flex items-center justify-center flex-none">
            {webUrl ? (
              <a
                href={webUrl}
                target="_blank"
                rel="noreferrer"
                title="Website"
                className="w-4 h-4 sm:w-5 sm:h-5 flex items-center justify-center rounded hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] transition-colors text-[var(--text-muted)]"
              >
                <FontAwesomeIcon icon={faGlobe} className="w-2.5 sm:w-3.5 h-2.5 sm:h-3.5" />
              </a>
            ) : null}
          </div>
        </div>
      </td>

      {/* 5. Email */}
      <td className="py-1.5 px-1 sm:px-2">
        <div className="flex items-center gap-1" style={{ maxWidth: 'clamp(120px, 14vw, 200px)' }}>
          <div className="relative flex-1 flex items-center min-w-0">
            {!canManageLeads ? (
              <div
                className="w-full text-xs px-0.5 py-0.5 truncate select-text"
                style={{
                  color: guest.email ? 'var(--text-primary)' : 'var(--text-muted)',
                  fontSize: 'clamp(9px, 0.25vw + 6.5px, 11px)',
                }}
                title={guest.email || '—'}
              >
                {guest.email || '—'}
              </div>
            ) : (
              <input
                type="text"
                defaultValue={guest.email || ''}
                key={guest.email || 'empty'}
                autoComplete="new-password"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck="false"
                data-1p-ignore="true"
                data-lpignore="true"
                data-form-type="other"
                aria-autocomplete="none"
                name={`field_email_people_${guest.id}`}
                onBlur={(e) => {
                  if (e.target.value !== (guest.email || '')) {
                    onUpdateField(guest.id, 'email', e.target.value);
                  }
                }}
                placeholder="Add email..."
                title={guest.email || 'Add email...'}
                className="w-full bg-transparent border-b border-transparent hover:border-[var(--border-subtle)] focus:border-[var(--color-primary)] focus:outline-none px-0.5 py-0.5 truncate"
                style={{
                  color: guest.email ? 'var(--text-primary)' : 'var(--text-muted)',
                  fontSize: 'clamp(9px, 0.25vw + 6.5px, 11px)',
                }}
              />
            )}
          </div>

          {/* Email count badge */}
          {emailCount > 1 && (
            <span
              className="flex-none text-[9px] font-bold px-1 py-0.5 rounded-full leading-none cursor-pointer"
              style={{
                backgroundColor: 'rgba(239, 68, 68, 0.12)',
                color: '#ef4444',
              }}
              title={`${emailCount} emails`}
              onClick={(e) => {
                e.stopPropagation();
                if (onEditEmails) onEditEmails(guest);
              }}
            >
              {emailCount}
            </span>
          )}

          {/* Copy button */}
          {guest.email && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                navigator.clipboard.writeText(guest.email || '');
                setCopiedEmail(true);
                setTimeout(() => setCopiedEmail(false), 1500);
              }}
              className="p-0.5 sm:p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer flex-none"
              title={copiedEmail ? 'Copied!' : 'Copy email'}
            >
              <FontAwesomeIcon
                icon={copiedEmail ? faCheck : faCopy}
                className={`w-2.5 h-2.5 ${copiedEmail ? 'text-[var(--color-primary)]' : ''}`}
              />
            </button>
          )}
        </div>
      </td>
    </tr>
  );
}

export const PeopleTableRow = React.memo(PeopleTableRowComponent);
