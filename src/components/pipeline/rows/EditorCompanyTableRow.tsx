'use client';

import React from 'react';
import { Guest } from '@/types/crm';
import { BRAND_COLORS, sanitizeUrlValue } from '@/lib/constants';
import CustomDropdown from '../CustomDropdown';
import { CompanyGroup } from './CompanyTableRow';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faGlobe,
  faLink,
  faArrowUpRightFromSquare,
  faNoteSticky,
  faAddressCard,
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
  onEditNotes: (guest: Guest) => void;
  onEditLinks: (guest: Guest) => void;
  onViewCompanyPeople?: (companyName: string) => void;
}

function EditorCompanyTableRowComponent({
  companyGroup,
  rowIndex,
  isSelected,
  isReadOnlyEditorTable,
  activeStatuses,
  onSelectCompany,
  onUpdateField,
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
      <td className="py-1.5 px-1 sm:px-2 text-center align-middle whitespace-nowrap">
        <span className="text-[11px] font-medium text-[var(--text-muted)]">
          {rowIndex ?? '—'}
        </span>
      </td>

      {/* 1. Company */}
      <td className="py-1.5 px-1 sm:px-2">
        <div
          className="font-bold text-[var(--text-primary)] leading-tight truncate"
          style={{
            fontSize: 'clamp(10px, 0.25vw + 7.5px, 12px)',
            maxWidth: 'clamp(90px, 11vw, 160px)',
          }}
          title={companyName}
        >
          {companyName}
        </div>
      </td>

      {/* 2. Socials */}
      <td className="py-1.5 px-1 sm:px-2">
        <div className="flex items-center gap-1 w-auto">
          {/* YouTube */}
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

          {/* LinkedIn */}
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

          {/* Website */}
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

      {/* 3. Assigned Editor */}
      <td className="py-1.5 px-1 sm:px-2">
        <div
          className="px-2 py-1 rounded-[var(--radius-sm)] border text-[11px] font-semibold truncate"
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
            value={primaryLead.status || 'new'}
            options={activeStatuses}
            isStatus={true}
            onChange={(val) => onUpdateField(primaryLead.id, 'status', val)}
          />
        )}
      </td>

      {/* 5. Notes (Swapped before Links!) */}
      <td className="py-1.5 px-1 sm:px-2">
        <button
          type="button"
          onClick={() => onEditNotes(primaryLead)}
          className="flex items-center gap-1 px-1.5 py-0.5 sm:py-1 rounded-[var(--radius-md)] font-semibold cursor-pointer transition-colors border hover:bg-[var(--bg-surface-hover)] whitespace-nowrap"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: notes?.trim() ? 'var(--color-primary-subtle)' : 'var(--bg-app)',
            color: notes?.trim() ? 'var(--color-primary)' : 'var(--text-secondary)',
            fontSize: 'clamp(9px, 0.25vw + 6.5px, 11px)',
          }}
          title={notes?.trim() ? notes : isReadOnlyEditorTable ? 'No notes' : 'Click to add notes'}
        >
          <FontAwesomeIcon icon={faNoteSticky} style={{ width: '10px', height: '10px' }} />
          <span>{notes?.trim() ? 'View' : isReadOnlyEditorTable ? 'None' : 'Add'}</span>
        </button>
      </td>

      {/* 6. Links (Swapped after Notes!) */}
      <td className="py-1.5 px-1 sm:px-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onEditLinks(primaryLead)}
            className="flex items-center gap-1 px-1.5 py-0.5 sm:py-1 rounded-[var(--radius-md)] font-semibold cursor-pointer transition-colors border hover:bg-[var(--bg-surface-hover)] whitespace-nowrap"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: primaryLead.episode_link?.trim() ? 'var(--color-primary-subtle)' : 'var(--bg-app)',
              color: primaryLead.episode_link?.trim() ? 'var(--color-primary)' : 'var(--text-secondary)',
              fontSize: 'clamp(9px, 0.25vw + 6.5px, 11px)',
            }}
            title={primaryLead.episode_link?.trim() ? primaryLead.episode_link : isReadOnlyEditorTable ? 'No link provided' : 'Click to add Drive/Delivery link'}
          >
            <FontAwesomeIcon icon={faLink} style={{ width: '10px', height: '10px' }} />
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

      {/* 7. Action (POC Button) */}
      <td className="py-1.5 px-1 sm:px-2 text-right">
        <div className="flex items-center justify-end">
          <button
            type="button"
            onClick={() => onViewCompanyPeople && onViewCompanyPeople(companyName)}
            className="h-7 w-7 flex items-center justify-center rounded-[var(--radius-sm)] border transition-all cursor-pointer hover:bg-[var(--bg-surface-hover)] relative group"
            style={{
              backgroundColor: 'var(--bg-app)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
            title={`View people for ${companyName} (${people.length} person/people)`}
          >
            <FontAwesomeIcon icon={faAddressCard} className="w-3.5 h-3.5 text-[var(--color-button-text)]" />
            {people.length > 1 && (
              <span
                className="absolute -top-1.5 -right-1.5 min-w-[15px] h-[15px] px-0.5 rounded-full text-[9px] font-bold flex items-center justify-center border"
                style={{
                  backgroundColor: 'var(--color-primary)',
                  borderColor: 'var(--color-button-text)',
                  color: 'var(--color-button-text)',
                }}
              >
                {people.length}
              </span>
            )}
          </button>
        </div>
      </td>
    </tr>
  );
}

export const EditorCompanyTableRow = React.memo(EditorCompanyTableRowComponent);
