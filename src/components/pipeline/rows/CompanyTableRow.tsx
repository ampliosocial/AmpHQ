'use client';

import React from 'react';
import { Guest } from '@/types/crm';
import {
  ICP_TIERS,
  OUTREACH_CHANNELS,
  BRAND_COLORS,
  sanitizeUrlValue,
} from '@/lib/constants';
import CustomDropdown from '../CustomDropdown';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faGlobe,
  faNoteSticky,
  faTrashCan,
  faAddressCard,
  faEnvelope,
} from '@fortawesome/free-solid-svg-icons';
import { faYoutube, faLinkedin } from '@fortawesome/free-brands-svg-icons';

export interface CompanyGroup {
  companyKey: string;
  companyName: string;
  industry: string;
  website: string;
  youtube: string;
  linkedin: string;
  people: Guest[];
  primaryLead: Guest;
  pocName: string;
  icp_tier: string;
  outreach_channel: string;
  status: string;
  linkedin_status: string;
  touches: string[];
  linkedin_touches: string[];
  notes: string;
}

interface CompanyTableRowProps {
  companyGroup: CompanyGroup;
  rowIndex?: number;
  isSelected: boolean;
  canManageLeads: boolean;
  activeStatuses: { value: string; label: string; color?: string; bg?: string }[];
  onSelectCompany: (companyKey: string) => void;
  onUpdateField: (guestId: string, field: keyof Guest, value: unknown) => void;
  onDeleteLead: (guestId: string) => void;
  onEditNotes: (guest: Guest) => void;
  onViewCompanyPeople?: (companyName: string) => void;
}

function CompanyTableRowComponent({
  companyGroup,
  rowIndex,
  isSelected,
  canManageLeads,
  onSelectCompany,
  onUpdateField,
  onDeleteLead,
  onEditNotes,
  onViewCompanyPeople,
}: CompanyTableRowProps) {
  const {
    companyName,
    industry,
    website,
    youtube,
    linkedin,
    people,
    primaryLead,
    icp_tier,
    outreach_channel,
    status,
    linkedin_status,
    touches,
    linkedin_touches,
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

  // Checkbox states for Campaign Stats
  const isEmailSent = Boolean(
    (status && status !== 'new') ||
    (touches && touches.some((t) => t && t.trim().length > 0))
  );

  const isLinkedinSent = Boolean(
    (linkedin_status && linkedin_status !== 'new') ||
    (linkedin_touches && linkedin_touches.some((t) => t && t.trim().length > 0))
  );

  const handleToggleEmailCheckbox = (checked: boolean) => {
    // If checking, set status to 'sent' (or keep if already non-new) and log touch if empty
    if (checked) {
      onUpdateField(primaryLead.id, 'status', status === 'new' ? 'sent' : status);
    } else {
      onUpdateField(primaryLead.id, 'status', 'new');
    }
  };

  const handleToggleLinkedinCheckbox = (checked: boolean) => {
    if (checked) {
      onUpdateField(primaryLead.id, 'linkedin_status', (linkedin_status === 'new' || !linkedin_status) ? 'sent' : linkedin_status);
    } else {
      onUpdateField(primaryLead.id, 'linkedin_status', 'new');
    }
  };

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

      {/* 2. Industry */}
      <td className="py-1.5 px-1 sm:px-2">
        <div
          className="text-[var(--text-secondary)] font-medium leading-tight truncate"
          style={{
            fontSize: 'clamp(9px, 0.2vw + 7px, 11px)',
            maxWidth: 'clamp(70px, 8vw, 120px)',
          }}
          title={industry}
        >
          {industry || '—'}
        </div>
      </td>

      {/* 3. Socials (YouTube, LinkedIn, Website) */}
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

      {/* 4. ICP */}
      <td className="py-1.5 px-1 sm:px-2">
        <CustomDropdown
          value={icp_tier || 'unmapped'}
          options={ICP_TIERS}
          disabled={!canManageLeads}
          onChange={(val) => onUpdateField(primaryLead.id, 'icp_tier', val)}
        />
      </td>

      {/* 5. Strategy */}
      <td className="py-1.5 px-1 sm:px-2">
        <CustomDropdown
          value={outreach_channel || 'unmapped'}
          options={OUTREACH_CHANNELS}
          disabled={!canManageLeads}
          onChange={(val) => onUpdateField(primaryLead.id, 'outreach_channel', val)}
        />
      </td>

      {/* 6. Campaign Stats (Two horizontally aligned checkboxes: Email & LinkedIn) */}
      <td className="py-1.5 px-1 sm:px-2">
        <div className="flex items-center gap-2.5 flex-nowrap">
          {/* Email Checkbox */}
          <label
            className={`flex items-center gap-1 text-[11px] font-semibold select-none px-1.5 py-0.5 rounded transition-colors ${canManageLeads ? 'cursor-pointer hover:bg-[var(--bg-surface-hover)]' : 'cursor-not-allowed opacity-60'}`}
            style={{
              color: isEmailSent ? 'var(--text-primary)' : 'var(--text-muted)',
            }}
            title={isEmailSent ? `Email sent (Status: ${status})` : 'Mark Email sent'}
          >
            <input
              type="checkbox"
              checked={isEmailSent}
              disabled={!canManageLeads}
              onChange={(e) => canManageLeads && handleToggleEmailCheckbox(e.target.checked)}
              className="cursor-pointer rounded accent-[var(--color-primary)] disabled:cursor-not-allowed"
            />
            <FontAwesomeIcon
              icon={faEnvelope}
              className={`w-2.5 h-2.5 ${isEmailSent ? 'text-rose-500' : 'opacity-60'}`}
            />
            <span>Email</span>
          </label>

          {/* LinkedIn Checkbox */}
          <label
            className={`flex items-center gap-1 text-[11px] font-semibold select-none px-1.5 py-0.5 rounded transition-colors ${canManageLeads ? 'cursor-pointer hover:bg-[var(--bg-surface-hover)]' : 'cursor-not-allowed opacity-60'}`}
            style={{
              color: isLinkedinSent ? 'var(--text-primary)' : 'var(--text-muted)',
            }}
            title={isLinkedinSent ? `LinkedIn sent (Status: ${linkedin_status})` : 'Mark LinkedIn sent'}
          >
            <input
              type="checkbox"
              checked={isLinkedinSent}
              disabled={!canManageLeads}
              onChange={(e) => canManageLeads && handleToggleLinkedinCheckbox(e.target.checked)}
              className="cursor-pointer rounded accent-[var(--color-primary)] disabled:cursor-not-allowed"
            />
            <FontAwesomeIcon
              icon={faLinkedin}
              className={`w-2.5 h-2.5 ${isLinkedinSent ? 'text-sky-600' : 'opacity-60'}`}
            />
            <span>LinkedIn</span>
          </label>
        </div>
      </td>

      {/* 7. Notes (Wide notes box styled like yt-sorting page) */}
      <td className="py-1.5 px-1 sm:px-2">
        <div
          onClick={() => onEditNotes(primaryLead)}
          className="flex items-center justify-between gap-1.5 p-1 rounded-[var(--radius-sm)] border cursor-pointer transition-all hover:bg-[var(--bg-surface-hover)] group"
          style={{
            width: '100%',
            minWidth: '220px',
            maxWidth: '340px',
            backgroundColor: 'var(--bg-subtle)',
            borderColor: 'var(--border-subtle)',
          }}
          title={notes?.trim() ? notes : 'Click to add notes'}
        >
          {notes?.trim() ? (
            <>
              <span
                className="text-[11px] font-medium truncate flex-1 min-w-0 pl-1.5"
                style={{ color: 'var(--text-secondary)' }}
              >
                {notes.trim()}
              </span>
              <span
                className="h-5 px-2 flex items-center justify-center gap-1 text-[10.5px] font-bold rounded-[var(--radius-xs)] flex-none"
                style={{
                  backgroundColor: 'var(--color-primary)',
                  color: 'var(--color-button-text)',
                }}
              >
                <FontAwesomeIcon icon={faNoteSticky} className="w-2.5 h-2.5" />
                <span>View</span>
              </span>
            </>
          ) : (
            <>
              <span
                className="text-[11px] italic truncate flex-1 min-w-0 pl-1.5"
                style={{ color: 'var(--text-muted)' }}
              >
                No notes added
              </span>
              <span
                className="h-5 px-2 flex items-center justify-center gap-1 text-[10.5px] font-semibold rounded-[var(--radius-xs)] border flex-none"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <FontAwesomeIcon icon={faNoteSticky} className="w-2.5 h-2.5 opacity-70" />
                <span>Add</span>
              </span>
            </>
          )}
        </div>
      </td>

      {/* 8. Action (POC button + Delete button) */}
      <td className="py-1.5 px-1 sm:px-2 text-right">
        <div className="flex items-center justify-end gap-1">
          {/* POC Button */}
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

          {/* Delete Button */}
          <button
            type="button"
            disabled={!canManageLeads}
            onClick={() => canManageLeads && onDeleteLead(primaryLead.id)}
            className={`p-1 sm:p-1.5 rounded-[var(--radius-sm)] transition-colors flex items-center justify-center ${
              canManageLeads
                ? 'cursor-pointer text-[var(--text-muted)] hover:text-red-500 hover:bg-[rgba(239,68,68,0.08)]'
                : 'cursor-not-allowed text-[var(--text-muted)] opacity-40'
            }`}
            title={canManageLeads ? `Delete ${companyName}` : 'Delete disabled (View Only)'}
          >
            <FontAwesomeIcon icon={faTrashCan} className="w-3 h-3" />
          </button>
        </div>
      </td>
    </tr>
  );
}

export const CompanyTableRow = React.memo(CompanyTableRowComponent);
