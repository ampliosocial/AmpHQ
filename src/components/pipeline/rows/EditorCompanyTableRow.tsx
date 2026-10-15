'use client';

import React from 'react';
import { Guest } from '@/types/crm';
import { BRAND_COLORS, sanitizeUrlValue } from '@/lib/constants';
import { sanitizeNotesDisplay } from '@/lib/metadataSerializer';
import CustomDropdown from '../CustomDropdown';
import { CompanyGroup } from './CompanyTableRow';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faGlobe,
  faLink,
  faArrowUpRightFromSquare,
  faNoteSticky,
  faAddressCard,
  faPenToSquare,
} from '@fortawesome/free-solid-svg-icons';
import { faYoutube, faLinkedin } from '@fortawesome/free-brands-svg-icons';

interface EditorCompanyTableRowProps {
  companyGroup: CompanyGroup;
  rowIndex?: number;
  isSelected: boolean;
  isReadOnlyEditorTable: boolean;
  canManageLeads: boolean;
  activeStatuses: { value: string; label: string; color?: string; bg?: string }[];
  onSelectCompany: (companyKey: string) => void;
  onUpdateField: (guestId: string, field: keyof Guest, value: unknown) => void;
  onEditLead?: (guest: Guest) => void;
  onEditNotes: (guest: Guest) => void;
  onEditLinks: (guest: Guest) => void;
  onViewCompanyPeople?: (companyName: string) => void;
}

function EditorCompanyTableRowComponent({
  companyGroup,
  rowIndex,
  isSelected,
  isReadOnlyEditorTable,
  canManageLeads,
  activeStatuses,
  onSelectCompany,
  onUpdateField,
  onEditLead,
  onEditNotes,
  onEditLinks,
  onViewCompanyPeople,
}: EditorCompanyTableRowProps) {
  const {
    companyName,
    website,
    youtube,
    linkedin,
    people,
    primaryLead,
    notes,
  } = companyGroup;

  const getSafeUrl = (raw?: string | null) => {
    const clean = sanitizeUrlValue(raw);
    if (!clean) return '';
    return clean.startsWith('http://') || clean.startsWith('https://') ? clean : `https://${clean}`;
  };

  const ytUrl = getSafeUrl(youtube);
  const liUrl = getSafeUrl(linkedin);
  const webUrl = getSafeUrl(website);

  const currentStatus = activeStatuses.find((s) => s.value === primaryLead.status) || activeStatuses[0];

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
            onChange={() => onSelectCompany(companyGroup.companyKey)}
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
            maxWidth: 'clamp(100px, 12vw, 170px)',
          }}
          title={companyName}
        >
          {companyName}
        </div>
      </td>

      {/* 2. Socials */}
      <td className="py-2 px-1 sm:px-2 w-[85px] min-w-[85px]">
        <div className="flex items-center gap-1.5">
          {/* YouTube */}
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

          {/* LinkedIn */}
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

          {/* Website */}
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

      {/* 3. Assigned Editor */}
      <td className="py-2 px-1 sm:px-2 min-w-[110px]">
        <div
          className="px-2 py-1 rounded-[var(--radius-sm)] border font-medium-11 truncate"
          style={{
            backgroundColor: primaryLead.assigned_name ? 'var(--color-primary-subtle)' : 'var(--bg-app)',
            borderColor: 'var(--border-subtle)',
            color: primaryLead.assigned_name ? 'var(--color-primary)' : 'var(--text-muted)',
            maxWidth: 'clamp(90px, 8vw, 120px)',
          }}
          title={primaryLead.assigned_name || 'Unassigned'}
        >
          {primaryLead.assigned_name || 'Unassigned'}
        </div>
      </td>

      {/* 4. Edit Status */}
      <td className="py-2 px-1 sm:px-2 min-w-[110px]">
        {isReadOnlyEditorTable ? (
          <div
            className="px-2 py-1 rounded-[var(--radius-sm)] border font-medium-11 truncate"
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
            value={primaryLead.status || 'new'}
            options={activeStatuses}
            isStatus={true}
            onChange={(val) => onUpdateField(primaryLead.id, 'status', val)}
          />
        )}
      </td>

      {/* 5. Notes (Swapped before Links!) */}
      <td className="py-2 px-1 sm:px-2 min-w-[90px]">
        {(() => {
          const displayNotes = sanitizeNotesDisplay(notes);
          return (
            <button
              type="button"
              onClick={() => onEditNotes(primaryLead)}
              className="flex items-center gap-1.5 px-2 py-1 rounded-[var(--radius-sm)] font-medium-11 cursor-pointer transition-colors border hover:bg-[var(--bg-surface-hover)] whitespace-nowrap"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: displayNotes ? 'var(--color-primary-subtle)' : 'var(--bg-app)',
                color: displayNotes ? 'var(--color-primary)' : 'var(--text-secondary)',
              }}
              title={displayNotes ? displayNotes : isReadOnlyEditorTable ? 'No notes' : 'Click to add notes'}
            >
              <FontAwesomeIcon icon={faNoteSticky} className="w-2.5 h-2.5" />
              <span>{displayNotes ? 'View' : isReadOnlyEditorTable ? 'None' : 'Add'}</span>
            </button>
          );
        })()}
      </td>

      {/* 6. Links (Swapped after Notes!) */}
      <td className="py-2 px-1 sm:px-2 min-w-[110px]">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onEditLinks(primaryLead)}
            className="flex items-center gap-1.5 px-2 py-1 rounded-[var(--radius-sm)] font-medium-11 cursor-pointer transition-colors border hover:bg-[var(--bg-surface-hover)] whitespace-nowrap"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: primaryLead.episode_link?.trim() ? 'var(--color-primary-subtle)' : 'var(--bg-app)',
              color: primaryLead.episode_link?.trim() ? 'var(--color-primary)' : 'var(--text-secondary)',
            }}
            title={primaryLead.episode_link?.trim() ? primaryLead.episode_link : isReadOnlyEditorTable ? 'No link provided' : 'Click to add Drive/Delivery link'}
          >
            <FontAwesomeIcon icon={faLink} className="w-2.5 h-2.5" />
            <span>
              {primaryLead.episode_link?.trim()
                ? 'Drive Link'
                : isReadOnlyEditorTable
                  ? 'No Link'
                  : 'Add Link'}
            </span>
          </button>
          {primaryLead.episode_link?.trim() && (
            <a
              href={primaryLead.episode_link.trim().startsWith('http') ? primaryLead.episode_link.trim() : 'https://' + primaryLead.episode_link.trim()}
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

      {/* 7. Action (POC Button + Edit button) */}
      <td className="py-2 px-1 sm:px-2 text-right w-[80px] min-w-[80px]">
        <div className="flex items-center justify-end gap-1">
          {/* POC Button (Only rendered when actual people are linked to this company) */}
          {(() => {
            const coLower = (companyName || '').trim().toLowerCase();
            const actualPeopleCount = people.filter((p) => {
              const pName = (p.name || '').trim().toLowerCase();
              const pCo = (p.company || '').trim().toLowerCase();
              return Boolean(pName && pName !== coLower && (!pCo || pName !== pCo));
            }).length;

            if (actualPeopleCount === 0) return null;

            return (
              <button
                type="button"
                onClick={() => onViewCompanyPeople && onViewCompanyPeople(companyName)}
                className="p-1.5 rounded hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] hover:text-[var(--color-primary)] transition-colors cursor-pointer relative group"
                title={`View people for ${companyName} (${actualPeopleCount} person/people)`}
              >
                <FontAwesomeIcon icon={faAddressCard} className="w-3.5 h-3.5" />
                <span
                  className="absolute -top-1 -right-1 min-w-[14px] h-[14px] px-0.5 rounded-full text-[9px] font-bold flex items-center justify-center border"
                  style={{
                    backgroundColor: 'var(--color-primary)',
                    borderColor: 'var(--color-button-text)',
                    color: 'var(--color-button-text)',
                  }}
                >
                  {actualPeopleCount}
                </span>
              </button>
            );
          })()}

          {canManageLeads && onEditLead && (
            <button
              type="button"
              onClick={() => onEditLead(primaryLead)}
              className="p-1.5 rounded hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] hover:text-[var(--color-primary)] transition-colors cursor-pointer"
              title={`Edit ${companyName}`}
            >
              <FontAwesomeIcon icon={faPenToSquare} className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </td>
    </tr>
  );
}

export const EditorCompanyTableRow = React.memo(EditorCompanyTableRowComponent);
