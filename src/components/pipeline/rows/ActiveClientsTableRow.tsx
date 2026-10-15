'use client';

import React from 'react';
import { Guest } from '@/types/crm';
import { ICP_TIERS, OUTREACH_CHANNELS, BRAND_COLORS, sanitizeUrlValue } from '@/lib/constants';
import { sanitizeNotesDisplay } from '@/lib/metadataSerializer';
import CustomDropdown from '../CustomDropdown';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faGlobe,
  faNoteSticky,
  faTrashCan,
  faAddressCard,
  faUserCheck,
} from '@fortawesome/free-solid-svg-icons';
import { faYoutube, faLinkedin } from '@fortawesome/free-brands-svg-icons';
import { CompanyGroup } from './CompanyTableRow';

interface ActiveClientsTableRowProps {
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

export function ActiveClientsTableRow({
  companyGroup,
  rowIndex,
  isSelected,
  canManageLeads,
  activeStatuses,
  onSelectCompany,
  onUpdateField,
  onDeleteLead,
  onEditNotes,
  onViewCompanyPeople,
}: ActiveClientsTableRowProps) {
  const {
    companyKey,
    companyName,
    industry,
    website,
    youtube,
    linkedin,
    people,
    primaryLead,
    pocName,
    icp_tier,
    outreach_channel,
    status,
    notes,
  } = companyGroup;

  const peopleCount = people.length;
  const leadId = primaryLead.id;

  const getSafeUrl = (raw?: string | null) => {
    const clean = sanitizeUrlValue(raw);
    if (!clean) return '';
    return clean.startsWith('http://') || clean.startsWith('https://') ? clean : `https://${clean}`;
  };

  const ytUrl = getSafeUrl(youtube);
  const liUrl = getSafeUrl(linkedin);
  const webUrl = getSafeUrl(website);

  const icpOptions = ICP_TIERS.map((tier) => ({
    value: tier.value,
    label: tier.label,
  }));

  const channelOptions = OUTREACH_CHANNELS.map((ch) => ({
    value: ch.value,
    label: ch.label,
  }));

  const statusOptions = activeStatuses.map((st) => ({
    value: st.value,
    label: st.label,
    color: st.color,
    bg: st.bg,
  }));

  const cleanNotesStr = sanitizeNotesDisplay(notes);
  const hasNotes = Boolean(cleanNotesStr && cleanNotesStr.length > 0);

  return (
    <tr
      className="transition-colors hover:bg-[var(--bg-surface-hover)]"
      style={{
        backgroundColor: isSelected ? 'var(--color-row-selected)' : 'transparent',
      }}
    >
      {/* Select Checkbox */}
      <td className="py-2 px-1 sm:px-2 w-8 sm:w-10 text-center align-middle">
        <div className="flex items-center justify-center">
          <input
            type="checkbox"
            checked={isSelected}
            onChange={() => onSelectCompany(companyKey)}
            className="custom-checkbox"
          />
        </div>
      </td>

      {/* Index Number */}
      <td className="py-2 px-1 sm:px-2 font-mono text-center w-[45px] min-w-[45px]" style={{ color: 'var(--text-muted)' }}>
        {rowIndex !== undefined ? rowIndex : '—'}
      </td>

      {/* Company Name + Active Badge */}
      <td className="py-2 px-1 sm:px-2 min-w-[140px] font-bold" style={{ color: 'var(--text-primary)' }}>
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="truncate">{companyName}</span>
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <FontAwesomeIcon icon={faUserCheck} className="w-2.5 h-2.5" />
            Active
          </span>
        </div>
      </td>

      {/* Industry */}
      <td className="py-2 px-1 sm:px-2 min-w-[90px] truncate" style={{ color: 'var(--text-secondary)' }}>
        {industry || '—'}
      </td>

      {/* Social Icons */}
      <td className="py-2 px-1 sm:px-2 w-[90px] min-w-[90px]">
        <div className="flex items-center gap-1.5">
          {webUrl ? (
            <a
              href={webUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-6 h-6 rounded flex items-center justify-center transition-opacity hover:opacity-80"
              style={{ color: 'var(--text-secondary)' }}
              title={webUrl}
            >
              <FontAwesomeIcon icon={faGlobe} className="w-3.5 h-3.5" />
            </a>
          ) : (
            <div className="w-6 h-6 flex items-center justify-center opacity-25" style={{ color: 'var(--text-muted)' }}>
              <FontAwesomeIcon icon={faGlobe} className="w-3.5 h-3.5" />
            </div>
          )}

          {ytUrl ? (
            <a
              href={ytUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-6 h-6 rounded flex items-center justify-center transition-opacity hover:opacity-80"
              style={{ color: BRAND_COLORS.youtube }}
              title={ytUrl}
            >
              <FontAwesomeIcon icon={faYoutube} className="w-3.5 h-3.5" />
            </a>
          ) : (
            <div className="w-6 h-6 flex items-center justify-center opacity-25" style={{ color: 'var(--text-muted)' }}>
              <FontAwesomeIcon icon={faYoutube} className="w-3.5 h-3.5" />
            </div>
          )}

          {liUrl ? (
            <a
              href={liUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-6 h-6 rounded flex items-center justify-center transition-opacity hover:opacity-80"
              style={{ color: BRAND_COLORS.linkedin }}
              title={liUrl}
            >
              <FontAwesomeIcon icon={faLinkedin} className="w-3.5 h-3.5" />
            </a>
          ) : (
            <div className="w-6 h-6 flex items-center justify-center opacity-25" style={{ color: 'var(--text-muted)' }}>
              <FontAwesomeIcon icon={faLinkedin} className="w-3.5 h-3.5" />
            </div>
          )}
        </div>
      </td>

      {/* Primary POC (Point of Contact Button) */}
      <td className="py-2 px-1 sm:px-2 min-w-[130px]">
        <button
          type="button"
          onClick={() => onViewCompanyPeople && onViewCompanyPeople(companyName)}
          className="inline-flex items-center gap-1.5 px-2 py-1 rounded-[var(--radius-sm)] border text-left text-xs transition-colors hover:bg-[var(--bg-subtle)] cursor-pointer"
          style={{
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
          title="View contacts for this company in People tab"
        >
          <FontAwesomeIcon icon={faAddressCard} className="w-3 h-3 text-[var(--color-primary)] flex-none" />
          <span className="font-semibold truncate max-w-[110px]">{pocName || 'No Contact'}</span>
          {peopleCount > 1 && pocName && (
            <span className="text-[10px] px-1 py-0.2 rounded font-bold bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
              +{peopleCount - 1}
            </span>
          )}
        </button>
      </td>

      {/* ICP Tier Dropdown */}
      <td className="py-2 px-1 sm:px-2 min-w-[110px]">
        <CustomDropdown
          value={icp_tier || 'unmapped'}
          options={icpOptions}
          disabled={!canManageLeads}
          onChange={(val: string) => onUpdateField(leadId, 'icp_tier', val)}
        />
      </td>

      {/* Strategy Channel Dropdown */}
      <td className="py-2 px-1 sm:px-2 min-w-[110px]">
        <CustomDropdown
          value={outreach_channel || 'unmapped'}
          options={channelOptions}
          disabled={!canManageLeads}
          onChange={(val: string) => onUpdateField(leadId, 'outreach_channel', val)}
        />
      </td>

      {/* Client Status Dropdown */}
      <td className="py-2 px-1 sm:px-2 min-w-[110px]">
        <CustomDropdown
          value={status || 'converted'}
          options={statusOptions}
          disabled={!canManageLeads}
          onChange={(val: string) => onUpdateField(leadId, 'status', val)}
        />
      </td>

      {/* Notes Trigger */}
      <td className="py-2 px-1 sm:px-2 min-w-[100px]">
        <button
          type="button"
          onClick={() => onEditNotes(primaryLead)}
          className="inline-flex items-center gap-1.5 px-2 py-1 rounded-[var(--radius-sm)] border text-xs transition-colors hover:bg-[var(--bg-subtle)] cursor-pointer"
          style={{
            borderColor: hasNotes ? 'var(--color-primary)' : 'var(--border-subtle)',
            color: hasNotes ? 'var(--color-primary)' : 'var(--text-secondary)',
            backgroundColor: hasNotes ? 'var(--color-primary-subtle)' : 'transparent',
          }}
          title={hasNotes ? cleanNotesStr : 'Add client notes / brief'}
        >
          <FontAwesomeIcon icon={faNoteSticky} className="w-3 h-3 flex-none" />
          <span className="truncate max-w-[90px]">{hasNotes ? 'View Notes' : 'Add Notes'}</span>
        </button>
      </td>

      {/* Action: Delete */}
      <td className="py-2 px-1 sm:px-2 text-right w-[60px] min-w-[60px]">
        {canManageLeads && (
          <button
            type="button"
            onClick={() => onDeleteLead(leadId)}
            className="p-1.5 rounded hover:bg-rose-500/10 text-rose-500 transition-colors cursor-pointer"
            title="Delete client"
          >
            <FontAwesomeIcon icon={faTrashCan} className="w-3.5 h-3.5" />
          </button>
        )}
      </td>
    </tr>
  );
}
