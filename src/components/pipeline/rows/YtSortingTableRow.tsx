'use client';

import React from 'react';
import { Guest } from '@/types/crm';
import { POTENTIAL_OPTIONS, CLASSIFICATION_SELECT_OPTIONS, BRAND_COLORS, sanitizeUrlValue } from '@/lib/constants';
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
                style={{ color: BRAND_COLORS.youtube }}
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
                style={{ color: BRAND_COLORS.linkedin }}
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

      {/* Classification (Tier Dropdown) */}
      <td className="py-1.5 px-1 sm:px-2">
        <CustomDropdown
          value={guest.yt_classification?.tier || 'unclassified'}
          options={CLASSIFICATION_SELECT_OPTIONS}
          isStatus={true}
          disabled={!canManageLeads}
          onChange={(val) => {
            if (val === 'unclassified') {
              onUpdateField(guest.id, 'yt_classification', undefined);
            } else {
              const updatedClassification = {
                ...(guest.yt_classification || {
                  channelId: '',
                  title: guest.company || guest.name || '',
                  uploadRhythm: 'Active',
                  medianMinutes: 30,
                  shortCount: 0,
                  longCount: 10,
                  score: 80,
                  signals: ['Manual classification'],
                  reasons: 'Manually classified by user',
                  classifiedAt: new Date().toISOString(),
                }),
                tier: val as 'A' | 'B' | 'C' | '',
                verdict: val === 'A' ? 'podcast' : val === 'B' ? 'long_form' : 'other',
              };
              onUpdateField(guest.id, 'yt_classification', updatedClassification);
            }
          }}
          width="135px"
        />
      </td>

      {/* Potential (Dropdown) */}
      <td className="py-1.5 px-1 sm:px-2">
        <CustomDropdown
          value={guest.potential || 'unmapped'}
          options={POTENTIAL_OPTIONS}
          isStatus={true}
          disabled={!canManageLeads}
          onChange={(val) => onUpdateField(guest.id, 'potential', val)}
        />
      </td>

      {/* Notes */}
      <td className="py-1.5 px-1 sm:px-2">
        <div
          onClick={() => onEditNotes(guest)}
          className="flex items-center justify-between gap-1.5 p-1 rounded-[var(--radius-sm)] border cursor-pointer transition-all hover:bg-[var(--bg-surface-hover)] group"
          style={{
            width: '100%',
            minWidth: '320px',
            maxWidth: '420px',
            backgroundColor: 'var(--bg-subtle)',
            borderColor: 'var(--border-subtle)',
          }}
          title={guest.notes?.trim() ? guest.notes : 'Click to add notes'}
        >
          {guest.notes?.trim() ? (
            <>
              <span
                className="text-[11px] font-medium truncate flex-1 min-w-0 pl-1.5"
                style={{ color: 'var(--text-secondary)' }}
              >
                {guest.notes.trim()}
              </span>
              <span
                className="h-5 px-2 flex items-center justify-center gap-1 text-[10.5px] font-bold rounded-[var(--radius-xs)] flex-none"
                style={{
                  backgroundColor: 'var(--color-primary)',
                  color: '#ffffff',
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

      {/* Actions */}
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
    </tr>
  );
}

export const YtSortingTableRow = React.memo(YtSortingTableRowComponent);
