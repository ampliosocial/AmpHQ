'use client';

import { YouTubeIcon, LinkedInIcon, WebsiteIcon } from '@/components/icons/BrandIcons';
import React from 'react';
import { Guest } from '@/types/crm';
import { POTENTIAL_OPTIONS, CLASSIFICATION_SELECT_OPTIONS, BRAND_COLORS, sanitizeUrlValue } from '@/lib/constants';
import { formatCompactNumber } from '@/lib/utils';
import { sanitizeNotesDisplay } from '@/lib/metadataSerializer';
import { summarizeNotes } from '@/lib/notesSummary';
import { parsePeople, notesWithoutPeople } from '@/lib/peopleNotes';
import PeopleNotesCell from '@/components/pipeline/PeopleNotesCell';
import CustomDropdown from '../CustomDropdown';
import {
  SFIcon,
  sfPlayFill,
  sfGlobe,
  sfPencil,
  sfTrash,
  sfNoteText,
  sfPlus,
  sfPersonCropCircle,
} from '@/components/icons';

interface YtSortingTableRowProps {
  guest: Guest;
  rowIndex: number;
  isSelected: boolean;
  canManageLeads: boolean;
  onSelectOne: (id: string, isShiftKey?: boolean) => void;
  onUpdateField: (guestId: string, field: keyof Guest, value: unknown) => void;
  onDeleteLead: (guestId: string) => void;
  onEditLead?: (guest: Guest) => void;
  onEditNotes: (guest: Guest) => void;
}

function YtSortingTableRowComponent({
  guest,
  rowIndex,
  isSelected,
  canManageLeads,
  onSelectOne,
  onUpdateField,
  onDeleteLead,
  onEditLead,
  onEditNotes,
}: YtSortingTableRowProps) {
  const notePeople = parsePeople(sanitizeNotesDisplay(guest.notes), guest.company);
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
          {rowIndex}
        </span>
      </td>

      {/* Company */}
      <td className="py-2 px-1 sm:px-2">
        <div
          className="text-[var(--text-primary)] font-bold-12 leading-tight truncate"
          style={{
            maxWidth: 'clamp(100px, 15vw, 200px)',
          }}
          title={guest.company || guest.name || ''}
        >
          {guest.company || guest.name || '—'}
        </div>
      </td>

      {/* Socials & Links */}
      <td className="py-2 px-1 sm:px-2 w-[85px] min-w-[85px]">
        <div className="flex items-center gap-1.5">
          {/* Slot 1: YouTube */}
          {ytUrl ? (
            <a
              href={ytUrl}
              target="_blank"
              rel="noreferrer"
              title="YouTube Channel"
              className="w-5 h-5 flex items-center justify-center rounded hover:opacity-80 transition-opacity"
              style={{ color: BRAND_COLORS.youtube }}
            >
              <YouTubeIcon className="w-4 h-4" />
            </a>
          ) : (
            <div className="w-5 h-5 flex items-center justify-center opacity-25 text-[var(--text-muted)]">
              <YouTubeIcon className="w-4 h-4" />
            </div>
          )}

          {/* Slot 2: LinkedIn */}
          {liUrl ? (
            <a
              href={liUrl}
              target="_blank"
              rel="noreferrer"
              title="LinkedIn Profile"
              className="w-5 h-5 flex items-center justify-center rounded hover:opacity-80 transition-opacity"
              style={{ color: BRAND_COLORS.linkedin }}
            >
              <LinkedInIcon className="w-4 h-4" />
            </a>
          ) : (
            <div className="w-5 h-5 flex items-center justify-center opacity-25 text-[var(--text-muted)]">
              <LinkedInIcon className="w-4 h-4" />
            </div>
          )}

          {/* Slot 3: Website */}
          {webUrl ? (
            <a
              href={webUrl}
              target="_blank"
              rel="noreferrer"
              title="Website"
              className="w-5 h-5 flex items-center justify-center rounded hover:opacity-80 transition-opacity text-[var(--text-secondary)]"
            >
              <WebsiteIcon className="w-4 h-4" />
            </a>
          ) : (
            <div className="w-5 h-5 flex items-center justify-center opacity-25 text-[var(--text-muted)]">
              <WebsiteIcon className="w-4 h-4" />
            </div>
          )}
        </div>
      </td>

      {/* Sub Count */}
      <td className="py-2 px-1 sm:px-2 text-left whitespace-nowrap">
        {(() => {
          let subs = guest.yt_classification?.subscribers;
          if (subs === undefined || subs === null) {
            const rawSub = guest.raw_data?.['Sub Count'] ?? guest.raw_data?.['sub count'] ?? guest.raw_data?.['Subscribers'];
            if (rawSub) {
              const cleaned = String(rawSub).replace(/,/g, '').trim();
              const parsed = parseFloat(cleaned);
              if (!isNaN(parsed)) subs = parsed;
            }
          }
          if (subs !== undefined && subs !== null) {
            return (
              <span
                className="font-medium-11 font-mono text-[var(--text-secondary)]"
                title={`${subs.toLocaleString()} Subscribers`}
              >
                {formatCompactNumber(subs)}
              </span>
            );
          }
          return <span className="font-medium-11 text-[var(--text-muted)]">—</span>;
        })()}
      </td>

      {/* Total Videos (Long & Short breakdown e.g. 1L 15S) */}
      <td className="py-2 px-1 sm:px-2 text-center whitespace-nowrap">
        {(() => {
          const yt = guest.yt_classification;
          if (!yt) return <span className="font-medium-11 text-[var(--text-muted)]">—</span>;

          const longCount = yt.longVideoCount ?? yt.longCount;
          const shortCount = yt.shortVideoCount ?? yt.shortCount;
          const totalVids = yt.videoCount ?? yt.totalVideos;

          if (longCount === undefined && shortCount === undefined) {
            if (totalVids !== undefined && totalVids > 0) {
              return (
                <span
                  className="font-medium-11 font-mono text-[var(--text-primary)]"
                  title={`${totalVids.toLocaleString()} Total Videos`}
                >
                  {formatCompactNumber(totalVids)}
                </span>
              );
            }
            return <span className="font-medium-11 text-[var(--text-muted)]">—</span>;
          }

          const l = longCount ?? 0;
          const s = shortCount ?? 0;

          return (
            <span
              className="inline-flex items-center justify-center gap-1.5 font-medium-11 font-mono text-[var(--text-secondary)]"
              title={`Recent uploads: ${l} Long Videos, ${s} Shorts (Total Channel Videos: ${totalVids ? totalVids.toLocaleString() : l + s})`}
            >
              <span>{l}L</span>
              <span className="opacity-40">•</span>
              <span>{s}S</span>
            </span>
          );
        })()}
      </td>

      {/* Classification (Tier Dropdown) */}
      <td className="py-2 px-1 sm:px-2">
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
      <td className="py-2 px-1 sm:px-2">
        <CustomDropdown
          value={guest.potential || 'unmapped'}
          options={POTENTIAL_OPTIONS}
          isStatus={true}
          disabled={!canManageLeads}
          onChange={(val) => onUpdateField(guest.id, 'potential', val)}
        />
      </td>

      {/* Notes */}
      <td className="py-2 px-1 sm:px-2 w-[200px] min-w-[160px]">
        {(() => {
          const displayNotes = sanitizeNotesDisplay(guest.notes);
          // Notes show the channel research; the people they name go to People notes
          const notesOnly = notesWithoutPeople(displayNotes, notePeople);
          const lineText = summarizeNotes(notesWithoutPeople(displayNotes, notePeople, true)).line || notesOnly.replace(/\s+/g, ' ').trim();
          return (
            <div
              onClick={() => onEditNotes(guest)}
              className="flex items-center justify-between gap-1 p-1 rounded-[var(--radius-sm)] border cursor-pointer transition-all hover:bg-[var(--bg-surface-hover)] group"
              style={{
                width: '100%',
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-subtle)',
              }}
              title={notesOnly ? notesOnly : 'Click to add notes'}
            >
              {displayNotes ? (
                <>
                  <span
                    className="font-medium-11 truncate flex-1 min-w-0 pl-1"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {lineText}
                  </span>
                  <span
                    className="h-5 px-1.5 flex items-center justify-center gap-1 text-[10px] font-bold rounded-[var(--radius-xs)] flex-none"
                    style={{
                      backgroundColor: 'var(--color-primary)',
                      color: 'var(--color-button-text)',
                    }}
                  >
                    <SFIcon icon={sfNoteText} className="w-2.5 h-2.5" />
                    <span>View</span>
                  </span>
                </>
              ) : (
                <>
                  <span
                    className="font-regular-11 italic truncate flex-1 min-w-0 pl-1 text-[10.5px]"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    No notes
                  </span>
                  <span
                    className="h-5 px-1.5 flex items-center justify-center gap-1 text-[10px] font-semibold rounded-[var(--radius-xs)] border flex-none"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <SFIcon icon={sfPlus} className="w-2.5 h-2.5" />
                    <span>Add</span>
                  </span>
                </>
              )}
            </div>
          );
        })()}
      </td>

      {/* People notes: the people the notes name (names and designations; Find email is on the lead set) */}
      <td className="py-2 px-1 sm:px-2 w-[210px] min-w-[190px]">
        <PeopleNotesCell people={notePeople} hasNotes={Boolean(sanitizeNotesDisplay(guest.notes))} />
      </td>

      {/* Actions (Edit button + Delete button) */}
      <td className="py-2 px-1 sm:px-2 text-right w-[80px] min-w-[80px]">
        {canManageLeads && (
          <div className="flex items-center justify-end gap-1">
            {onEditLead && (
              <button
                type="button"
                onClick={() => onEditLead(guest)}
                className="p-1.5 rounded hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] hover:text-[var(--color-primary)] transition-colors cursor-pointer"
                title="Edit Lead"
              >
                <SFIcon icon={sfPencil} className="w-3 h-3" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onDeleteLead(guest.id)}
              className="p-1.5 rounded hover:bg-rose-500/10 text-rose-500 transition-colors cursor-pointer"
              title="Delete Lead"
            >
              <SFIcon icon={sfTrash} className="w-3 h-3" />
            </button>
          </div>
        )}
      </td>
    </tr>
  );
}

export const YtSortingTableRow = React.memo(YtSortingTableRowComponent);
