'use client';

import React, { useState } from 'react';
import { Guest } from '@/types/crm';
import {
  ICP_TIERS,
  OUTREACH_CHANNELS,
  LEAD_STATUSES,
  BRAND_COLORS,
  sanitizeUrlValue,
} from '@/lib/constants';
import { sanitizeNotesDisplay } from '@/lib/metadataSerializer';
import CustomDropdown from '../CustomDropdown';
import TouchesTracker from '../TouchesTracker';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faCopy,
  faCheck,
  faPlus,
  faGlobe,
  faLink,
  faArrowUpRightFromSquare,
  faNoteSticky,
  faTrashCan,
} from '@fortawesome/free-solid-svg-icons';
import { faYoutube, faLinkedin } from '@fortawesome/free-brands-svg-icons';

interface OutreachTableRowProps {
  guest: Guest;
  isSelected: boolean;
  isEditorView: boolean;
  isReadOnlyEditorTable: boolean;
  canManageLeads: boolean;
  activeStatuses: { value: string; label: string; color?: string; bg?: string }[];
  onSelectOne: (id: string) => void;
  onUpdateField: (guestId: string, field: keyof Guest, value: unknown) => void;
  onDeleteLead: (guestId: string) => void;
  onEditEmails: (guest: Guest) => void;
  onEditNotes: (guest: Guest) => void;
  onEditLinks: (guest: Guest) => void;
}

function OutreachTableRowComponent({
  guest,
  isSelected,
  isEditorView,
  isReadOnlyEditorTable,
  canManageLeads,
  activeStatuses,
  onSelectOne,
  onUpdateField,
  onDeleteLead,
  onEditEmails,
  onEditNotes,
  onEditLinks,
}: OutreachTableRowProps) {
  const [copiedEmail, setCopiedEmail] = useState(false);

  const getSafeUrl = (raw?: string | null) => {
    const clean = sanitizeUrlValue(raw);
    if (!clean) return '';
    return clean.startsWith('http://') || clean.startsWith('https://') ? clean : `https://${clean}`;
  };

  const ytUrl = getSafeUrl(guest.youtube);
  const liUrl = getSafeUrl(guest.linkedin);
  const webUrl = getSafeUrl(guest.website);
  const currentStatus = activeStatuses.find((s) => s.value === guest.status) || activeStatuses[0];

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
            onChange={() => onSelectOne(guest.id)}
            className="custom-checkbox"
          />
        </div>
      </td>

      {/* Company (Desktop/Tablet) */}
      <td className="py-1.5 px-1 sm:px-2 hidden sm:table-cell">
        <div
          className="text-[var(--text-secondary)] font-medium leading-tight truncate"
          style={{
            fontSize: 'clamp(9px, 0.2vw + 7px, 11px)',
            maxWidth: 'clamp(65px, 7.5vw, 105px)',
          }}
          title={guest.company || ''}
        >
          {guest.company || '—'}
        </div>
      </td>

      {/* Name (+ sub-company on mobile) */}
      <td className="py-1.5 px-1 sm:px-2">
        <div
          className="font-bold text-[var(--text-primary)] leading-tight truncate"
          style={{
            fontSize: 'clamp(10px, 0.25vw + 7.5px, 12px)',
            maxWidth: 'clamp(70px, 8.5vw, 115px)',
          }}
          title={guest.name}
        >
          {guest.name}
        </div>
        <div
          className="sm:hidden text-[var(--text-muted)] truncate"
          style={{
            fontSize: 'clamp(8.5px, 0.2vw + 6px, 9.5px)',
            maxWidth: 'clamp(60px, 7.5vw, 95px)',
          }}
          title={guest.company || guest.role || ''}
        >
          {guest.company || guest.role || ''}
        </div>
      </td>

      {/* Designation */}
      <td className="py-1.5 px-1 sm:px-2 hidden md:table-cell">
        <div
          className="text-[var(--text-secondary)] font-medium leading-tight truncate"
          style={{
            fontSize: 'clamp(9px, 0.2vw + 7px, 11px)',
            maxWidth: 'clamp(60px, 7vw, 95px)',
          }}
          title={guest.role || ''}
        >
          {guest.role || '—'}
        </div>
      </td>

      {/* Email */}
      <td className="py-1.5 px-1 sm:px-2 hidden lg:table-cell">
        <div className="flex items-center gap-1" style={{ maxWidth: 'clamp(100px, 12vw, 160px)' }}>
          <div className="relative flex-1 flex items-center min-w-0">
            {isReadOnlyEditorTable ? (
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
                name={`field_email_${guest.id}`}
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
                onEditEmails(guest);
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

          {/* Plus button */}
          {!isReadOnlyEditorTable && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onEditEmails(guest);
              }}
              className="p-0.5 sm:p-1 rounded text-[var(--text-muted)] hover:text-[var(--color-primary)] hover:bg-[var(--color-primary-subtle)] transition-colors cursor-pointer flex-none"
              title="Manage multiple emails"
            >
              <FontAwesomeIcon icon={faPlus} className="w-2 h-2" />
            </button>
          )}
        </div>
      </td>

      {/* Socials & Links */}
      <td className="py-1.5 px-1 sm:px-2">
        <div className="flex items-center gap-1 w-auto">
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

      {/* ICP Tier */}
      {!isEditorView && (
        <td className="py-1.5 px-1 sm:px-2 hidden xl:table-cell">
          <CustomDropdown
            value={guest.icp_tier || 'unmapped'}
            options={ICP_TIERS}
            disabled={!canManageLeads || isReadOnlyEditorTable}
            onChange={(val) => onUpdateField(guest.id, 'icp_tier', val)}
          />
        </td>
      )}

      {/* Outreach Strategy */}
      {!isEditorView && (
        <td className="py-1.5 px-1 sm:px-2 hidden lg:table-cell">
          <CustomDropdown
            value={guest.outreach_channel || 'unmapped'}
            options={OUTREACH_CHANNELS}
            disabled={!canManageLeads || isReadOnlyEditorTable}
            onChange={(val) => onUpdateField(guest.id, 'outreach_channel', val)}
          />
        </td>
      )}

      {/* Assigned Editor Column */}
      {isEditorView && (
        <td className="py-1.5 px-1 sm:px-2">
          <div
            className="px-2 py-1 rounded-[var(--radius-sm)] border text-[11px] font-semibold truncate"
            style={{
              backgroundColor: guest.assigned_name ? 'var(--color-primary-subtle)' : 'var(--bg-app)',
              borderColor: 'var(--border-subtle)',
              color: guest.assigned_name ? 'var(--color-primary)' : 'var(--text-muted)',
              maxWidth: 'clamp(90px, 8vw, 120px)',
            }}
            title={guest.assigned_name || 'Unassigned'}
          >
            {guest.assigned_name || 'Unassigned'}
          </div>
        </td>
      )}

      {/* Edit Status / Outreach Status */}
      <td className="py-1.5 px-1 sm:px-2">
        {isReadOnlyEditorTable ? (
          <div
            className="px-2 py-1 rounded-[var(--radius-sm)] border text-[11px] font-semibold truncate"
            style={{
              backgroundColor: currentStatus.bg || 'var(--bg-surface-hover)',
              borderColor: 'var(--border-subtle)',
              color: currentStatus.color || 'var(--text-primary)',
              maxWidth: 'clamp(90px, 8vw, 120px)',
            }}
            title={currentStatus.label}
          >
            {currentStatus.label}
          </div>
        ) : (
          <CustomDropdown
            value={guest.status || 'new'}
            options={activeStatuses}
            isStatus={true}
            onChange={(val) => onUpdateField(guest.id, 'status', val)}
          />
        )}
      </td>

      {/* LinkedIn Status */}
      {!isEditorView && (
        <td className="py-1.5 px-1 sm:px-2 hidden md:table-cell">
          <CustomDropdown
            value={guest.linkedin_status || 'new'}
            options={LEAD_STATUSES}
            isStatus={true}
            onChange={(val) => onUpdateField(guest.id, 'linkedin_status', val)}
          />
        </td>
      )}

      {/* Follow-ups */}
      {!isEditorView && (
        <td className="py-1.5 px-1 sm:px-2">
          <TouchesTracker
            touches={guest.touches || []}
            linkedinTouches={guest.linkedin_touches || []}
            onChange={(newTouches) => onUpdateField(guest.id, 'touches', newTouches)}
            onLinkedinChange={(newLiTouches) => onUpdateField(guest.id, 'linkedin_touches', newLiTouches)}
          />
        </td>
      )}

      {/* Notes */}
      <td className="py-1.5 px-1 sm:px-2 hidden sm:table-cell">
        {(() => {
          const displayNotes = sanitizeNotesDisplay(guest.notes);
          return (
            <button
              type="button"
              onClick={() => onEditNotes(guest)}
              className="flex items-center gap-1 px-1.5 py-0.5 sm:py-1 rounded-[var(--radius-md)] font-semibold cursor-pointer transition-colors border hover:bg-[var(--bg-surface-hover)] whitespace-nowrap"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: displayNotes ? 'var(--color-primary-subtle)' : 'var(--bg-app)',
                color: displayNotes ? 'var(--color-primary)' : 'var(--text-secondary)',
                fontSize: 'clamp(9px, 0.25vw + 6.5px, 11px)',
              }}
              title={displayNotes ? displayNotes : isReadOnlyEditorTable ? 'No notes' : 'Click to add notes'}
            >
              <FontAwesomeIcon icon={faNoteSticky} style={{ width: '10px', height: '10px' }} />
              <span>{displayNotes ? 'View' : isReadOnlyEditorTable ? 'None' : 'Add'}</span>
            </button>
          );
        })()}
      </td>

      {/* Links / Deliverable URL */}
      {isEditorView && (
        <td className="py-1.5 px-1 sm:px-2">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onEditLinks(guest)}
              className="flex items-center gap-1 px-1.5 py-0.5 sm:py-1 rounded-[var(--radius-md)] font-semibold cursor-pointer transition-colors border hover:bg-[var(--bg-surface-hover)] whitespace-nowrap"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: guest.episode_link?.trim() ? 'var(--color-primary-subtle)' : 'var(--bg-app)',
                color: guest.episode_link?.trim() ? 'var(--color-primary)' : 'var(--text-secondary)',
                fontSize: 'clamp(9px, 0.25vw + 6.5px, 11px)',
              }}
              title={guest.episode_link?.trim() ? guest.episode_link : isReadOnlyEditorTable ? 'No link provided' : 'Click to add Drive/Delivery link'}
            >
              <FontAwesomeIcon icon={faLink} style={{ width: '10px', height: '10px' }} />
              <span>
                {guest.episode_link?.trim()
                  ? 'Drive Link'
                  : isReadOnlyEditorTable
                    ? 'No Link'
                    : 'Add Link'}
              </span>
            </button>
            {guest.episode_link?.trim() && (
              <a
                href={guest.episode_link.trim().startsWith('http') ? guest.episode_link.trim() : 'https://' + guest.episode_link.trim()}
                target="_blank"
                rel="noreferrer"
                className="p-1 rounded text-[var(--color-primary)] hover:bg-[var(--color-primary-subtle)] transition-colors flex-none"
                title="Open Drive/Deliverable Link in new tab"
                onClick={(e) => e.stopPropagation()}
              >
                <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="w-2.5 h-2.5" />
              </a>
            )}
          </div>
        </td>
      )}

      {/* Actions */}
      {!isEditorView && (
        <td className="py-1.5 px-1 sm:px-2 text-right">
          <button
            type="button"
            disabled={!canManageLeads}
            onClick={() => canManageLeads && onDeleteLead(guest.id)}
            className={`p-1 sm:p-1.5 rounded-[var(--radius-sm)] transition-colors flex items-center justify-center ml-auto ${
              canManageLeads
                ? 'cursor-pointer text-[var(--text-muted)] hover:text-red-500 hover:bg-[rgba(239,68,68,0.08)]'
                : 'cursor-not-allowed text-[var(--text-muted)] opacity-40'
            }`}
            title={canManageLeads ? 'Delete Lead' : 'Delete disabled (View Only)'}
          >
            <FontAwesomeIcon icon={faTrashCan} className="w-3 h-3" />
          </button>
        </td>
      )}
    </tr>
  );
}

export const OutreachTableRow = React.memo(OutreachTableRowComponent);
