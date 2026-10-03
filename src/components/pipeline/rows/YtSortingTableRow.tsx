'use client';

import React from 'react';
import { Guest } from '@/types/crm';
import { POTENTIAL_OPTIONS, sanitizeUrlValue } from '@/lib/constants';
import CustomDropdown from '../CustomDropdown';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faGlobe,
  faNoteSticky,
  faTrashCan,
} from '@fortawesome/free-solid-svg-icons';
import { faYoutube, faLinkedin } from '@fortawesome/free-brands-svg-icons';

interface YtSortingTableRowProps {
  guest: Guest;
  isSelected: boolean;
  canManageLeads: boolean;
  onSelectOne: (id: string) => void;
  onUpdateField: (guestId: string, field: keyof Guest, value: unknown) => void;
  onDeleteLead: (guestId: string) => void;
  onEditNotes: (guest: Guest) => void;
}

function YtSortingTableRowComponent({
  guest,
  isSelected,
  canManageLeads,
  onSelectOne,
  onUpdateField,
  onDeleteLead,
  onEditNotes,
}: YtSortingTableRowProps) {
  const getSafeUrl = (raw?: string | null) => {
    const clean = sanitizeUrlValue(raw);
    if (!clean) return '';
    return clean.startsWith('http://') || clean.startsWith('https://') ? clean : `https://${clean}`;
  };

  const ytUrl = getSafeUrl(guest.youtube);
  const liUrl = getSafeUrl(guest.linkedin);
  const webUrl = getSafeUrl(guest.website);

  return (
    <tr
      className="transition-colors hover:bg-[var(--bg-surface-hover)]"
      style={{
        backgroundColor: isSelected ? 'var(--color-primary-subtle)' : 'transparent',
      }}
    >
      {/* Select Checkbox */}
      <td className="py-1.5 px-1 sm:px-2">
        <input
          type="checkbox"
          checked={isSelected}
          onChange={() => onSelectOne(guest.id)}
          className="cursor-pointer"
        />
      </td>

      {/* Company */}
      <td className="py-1.5 px-1 sm:px-2">
        <div
          className="text-[var(--text-primary)] font-semibold leading-tight truncate"
          style={{
            fontSize: 'clamp(10px, 0.25vw + 7.5px, 12px)',
            maxWidth: 'clamp(100px, 15vw, 200px)',
          }}
          title={guest.company || guest.name || ''}
        >
          {guest.company || guest.name || '—'}
        </div>
      </td>

      {/* Socials & Links */}
      <td className="py-1.5 px-1 sm:px-2">
        <div className="flex items-center gap-1 w-auto">
          {/* Slot 1: YouTube */}
          <div className="w-4 h-4 sm:w-5 sm:h-5 flex items-center justify-center flex-none">
            {ytUrl ? (
              <a
                href={ytUrl}
                target="_blank"
                rel="noreferrer"
                title="YouTube Channel"
                className="w-4 h-4 sm:w-5 sm:h-5 flex items-center justify-center rounded hover:bg-[var(--bg-surface-hover)] transition-colors"
                style={{ color: '#FF0000' }}
              >
                <FontAwesomeIcon icon={faYoutube} className="w-2.5 sm:w-3.5 h-2.5 sm:h-3.5" />
              </a>
            ) : null}
          </div>

          {/* Slot 2: LinkedIn */}
          <div className="w-4 h-4 sm:w-5 sm:h-5 flex items-center justify-center flex-none">
            {liUrl ? (
              <a
                href={liUrl}
                target="_blank"
                rel="noreferrer"
                title="LinkedIn Profile"
                className="w-4 h-4 sm:w-5 sm:h-5 flex items-center justify-center rounded hover:bg-[var(--bg-surface-hover)] transition-colors"
                style={{ color: '#0A66C2' }}
              >
                <FontAwesomeIcon icon={faLinkedin} className="w-2.5 sm:w-3.5 h-2.5 sm:h-3.5" />
              </a>
            ) : null}
          </div>

          {/* Slot 3: Website */}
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

      {/* Potential (Dropdown) */}
      <td className="py-1.5 px-1 sm:px-2">
        <CustomDropdown
          value={guest.potential || 'unmapped'}
          options={POTENTIAL_OPTIONS}
          isStatus={true}
          onChange={(val) => onUpdateField(guest.id, 'potential', val)}
        />
      </td>

      {/* Notes */}
      <td className="py-1.5 px-1 sm:px-2">
        <button
          type="button"
          onClick={() => onEditNotes(guest)}
          className="flex items-center gap-1 px-1.5 py-0.5 sm:py-1 rounded-[var(--radius-md)] font-semibold cursor-pointer transition-colors border hover:bg-[var(--bg-surface-hover)] whitespace-nowrap"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: guest.notes?.trim() ? 'var(--color-primary-subtle)' : 'var(--bg-app)',
            color: guest.notes?.trim() ? 'var(--color-primary)' : 'var(--text-secondary)',
            fontSize: 'clamp(9px, 0.25vw + 6.5px, 11px)',
          }}
          title={guest.notes?.trim() ? guest.notes : 'Click to add notes'}
        >
          <FontAwesomeIcon icon={faNoteSticky} style={{ width: '10px', height: '10px' }} />
          <span>{guest.notes?.trim() ? 'View' : 'Add'}</span>
        </button>
      </td>

      {/* Actions */}
      <td className="py-1.5 px-1 sm:px-2 text-right">
        {canManageLeads ? (
          <button
            type="button"
            onClick={() => onDeleteLead(guest.id)}
            className="p-1 sm:p-1.5 rounded-[var(--radius-sm)] transition-colors cursor-pointer text-[var(--text-muted)] hover:text-red-500 hover:bg-[rgba(239,68,68,0.08)] flex items-center justify-center ml-auto"
            title="Delete Lead"
          >
            <FontAwesomeIcon icon={faTrashCan} className="w-3 h-3" />
          </button>
        ) : (
          <span className="text-[10px] text-[var(--text-muted)] italic pr-1">Sample</span>
        )}
      </td>
    </tr>
  );
}

export const YtSortingTableRow = React.memo(YtSortingTableRowComponent);
