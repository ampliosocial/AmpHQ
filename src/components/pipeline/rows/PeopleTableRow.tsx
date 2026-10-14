'use client';

import React, { useState } from 'react';
import { Guest } from '@/types/crm';
import { BRAND_COLORS, sanitizeUrlValue } from '@/lib/constants';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faCopy,
  faCheck,
  faGlobe,
  faPenToSquare,
  faTrashCan,
} from '@fortawesome/free-solid-svg-icons';
import { faYoutube, faLinkedin } from '@fortawesome/free-brands-svg-icons';

interface PeopleTableRowProps {
  guest: Guest;
  rowIndex?: number;
  isSelected: boolean;
  canManageLeads: boolean;
  onSelectOne: (id: string, isShiftKey?: boolean) => void;
  onUpdateField: (guestId: string, field: keyof Guest, value: unknown) => void;
  onDeleteLead?: (guestId: string) => void;
  onEditLead?: (guest: Guest) => void;
  onEditEmails?: (guest: Guest) => void;
}

function PeopleTableRowComponent({
  guest,
  rowIndex,
  isSelected,
  canManageLeads,
  onSelectOne,
  onUpdateField,
  onDeleteLead,
  onEditLead,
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
      <td className="py-2 px-1 sm:px-2 text-center align-middle whitespace-nowrap">
        <span className="font-medium-11 text-[var(--text-muted)]">
          {rowIndex ?? '—'}
        </span>
      </td>

      {/* 1. Company */}
      <td className="py-2 px-1 sm:px-2">
        <div
          className="font-bold-12 text-[var(--text-primary)] leading-tight truncate"
          style={{
            maxWidth: 'clamp(100px, 12vw, 160px)',
          }}
          title={guest.company || ''}
        >
          {guest.company || '—'}
        </div>
      </td>

      {/* 2. Name (Strictly for actual people; company name is never considered a person name) */}
      <td className="py-2 px-1 sm:px-2">
        {(() => {
          const isPersonName = Boolean(
            guest.name &&
            guest.name.trim() &&
            (!guest.company || guest.name.trim().toLowerCase() !== guest.company.trim().toLowerCase())
          );
          const displayName = isPersonName ? guest.name.trim() : '—';
          return (
            <div
              className="font-medium-12 text-[var(--text-primary)] leading-tight truncate"
              style={{
                maxWidth: 'clamp(100px, 12vw, 150px)',
              }}
              title={displayName}
            >
              {displayName}
            </div>
          );
        })()}
      </td>

      {/* 3. Designation */}
      <td className="py-2 px-1 sm:px-2">
        <div
          className="font-medium-12 text-[var(--text-secondary)] leading-tight truncate"
          style={{
            maxWidth: 'clamp(70px, 9vw, 130px)',
          }}
          title={guest.role || ''}
        >
          {guest.role || '—'}
        </div>
      </td>

      {/* 4. Social */}
      <td className="py-2 px-1 sm:px-2 w-[85px] min-w-[85px]">
        <div className="flex items-center gap-1.5">
          {ytUrl ? (
            <a
              href={ytUrl}
              target="_blank"
              rel="noreferrer"
              title="YouTube Channel"
              className="w-5 h-5 flex items-center justify-center rounded hover:opacity-80 transition-opacity"
              style={{ color: BRAND_COLORS.youtube }}
            >
              <FontAwesomeIcon icon={faYoutube} className="w-3.5 h-3.5" />
            </a>
          ) : (
            <div className="w-5 h-5 flex items-center justify-center opacity-25 text-[var(--text-muted)]">
              <FontAwesomeIcon icon={faYoutube} className="w-3.5 h-3.5" />
            </div>
          )}

          {liUrl ? (
            <a
              href={liUrl}
              target="_blank"
              rel="noreferrer"
              title="LinkedIn Profile"
              className="w-5 h-5 flex items-center justify-center rounded hover:opacity-80 transition-opacity"
              style={{ color: BRAND_COLORS.linkedin }}
            >
              <FontAwesomeIcon icon={faLinkedin} className="w-3.5 h-3.5" />
            </a>
          ) : (
            <div className="w-5 h-5 flex items-center justify-center opacity-25 text-[var(--text-muted)]">
              <FontAwesomeIcon icon={faLinkedin} className="w-3.5 h-3.5" />
            </div>
          )}

          {webUrl ? (
            <a
              href={webUrl}
              target="_blank"
              rel="noreferrer"
              title="Website"
              className="w-5 h-5 flex items-center justify-center rounded hover:opacity-80 transition-opacity text-[var(--text-secondary)]"
            >
              <FontAwesomeIcon icon={faGlobe} className="w-3.5 h-3.5" />
            </a>
          ) : (
            <div className="w-5 h-5 flex items-center justify-center opacity-25 text-[var(--text-muted)]">
              <FontAwesomeIcon icon={faGlobe} className="w-3.5 h-3.5" />
            </div>
          )}
        </div>
      </td>

      {/* 5. Email */}
      <td className="py-2 px-1 sm:px-2 min-w-[140px]">
        <div className="flex items-center gap-1.5" style={{ maxWidth: 'clamp(140px, 16vw, 220px)' }}>
          <div className="relative flex-1 flex items-center min-w-0">
            {!canManageLeads ? (
              <div
                className="w-full font-mono text-xs truncate select-text"
                style={{
                  color: guest.email ? 'var(--text-secondary)' : 'var(--text-muted)',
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
                className="w-full bg-transparent font-mono text-xs border-b border-transparent hover:border-[var(--border-subtle)] focus:border-[var(--color-primary)] focus:outline-none px-0.5 py-0.5 truncate text-[var(--text-secondary)]"
              />
            )}
          </div>

          {/* Email count badge */}
          {emailCount > 1 && (
            <span
              className="flex-none text-[9px] font-bold px-1.5 py-0.5 rounded-full leading-none cursor-pointer"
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
              className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer flex-none"
              title={copiedEmail ? 'Copied!' : 'Copy email'}
            >
              <FontAwesomeIcon
                icon={copiedEmail ? faCheck : faCopy}
                className={`w-2.5 h-2.5 ${copiedEmail ? 'text-emerald-500' : ''}`}
              />
            </button>
          )}
        </div>
      </td>

      {/* 6. Action (Edit button + Delete button) */}
      <td className="py-2 px-1 sm:px-2 text-right w-[80px] min-w-[80px]">
        {canManageLeads && (
          <div className="flex items-center justify-end gap-1">
            {onEditLead && (
              <button
                type="button"
                onClick={() => onEditLead(guest)}
                className="p-1.5 rounded hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] hover:text-[var(--color-primary)] transition-colors cursor-pointer"
                title={`Edit ${guest.name || 'person'}`}
              >
                <FontAwesomeIcon icon={faPenToSquare} className="w-3.5 h-3.5" />
              </button>
            )}
            {onDeleteLead && (
              <button
                type="button"
                onClick={() => onDeleteLead(guest.id)}
                className="p-1.5 rounded hover:bg-rose-500/10 text-rose-500 transition-colors cursor-pointer"
                title={`Delete ${guest.name || 'person'}`}
              >
                <FontAwesomeIcon icon={faTrashCan} className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
      </td>
    </tr>
  );
}

export const PeopleTableRow = React.memo(PeopleTableRowComponent);
