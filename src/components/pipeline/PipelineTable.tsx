'use client';

import React, { useState } from 'react';
import { Guest } from '@/types/crm';
import {
  ICP_TIERS,
  OUTREACH_CHANNELS,
  LEAD_STATUSES,
  POTENTIAL_OPTIONS,
  sanitizeUrlValue,
} from '@/lib/constants';
import CustomDropdown from './CustomDropdown';
import TouchesTracker from './TouchesTracker';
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

interface PipelineTableProps {
  isYtSorting: boolean;
  isEditorView: boolean;
  isReadOnlyEditorTable: boolean;
  canManageLeads: boolean;
  paginatedGuests: Guest[];
  selectedIds: string[];
  isAllFilteredSelected: boolean;
  isSomeFilteredSelected: boolean;
  activeStatuses: { value: string; label: string; color?: string; bg?: string }[];
  onSelectAll: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onSelectOne: (id: string) => void;
  onUpdateField: (guestId: string, field: keyof Guest, value: unknown) => void;
  onDeleteLead: (guestId: string) => void;
  onEditEmails: (guest: Guest) => void;
  onEditNotes: (guest: Guest) => void;
  onEditLinks: (guest: Guest) => void;
  totalFilteredCount: number;
  totalSetCount: number;
}

export default function PipelineTable({
  isYtSorting,
  isEditorView,
  isReadOnlyEditorTable,
  canManageLeads,
  paginatedGuests,
  selectedIds,
  isAllFilteredSelected,
  isSomeFilteredSelected,
  activeStatuses,
  onSelectAll,
  onSelectOne,
  onUpdateField,
  onDeleteLead,
  onEditEmails,
  onEditNotes,
  onEditLinks,
  totalFilteredCount,
  totalSetCount,
}: PipelineTableProps) {
  const [copiedEmailId, setCopiedEmailId] = useState<string | null>(null);

  return (
    <div
      className="border rounded-[var(--radius-lg)] overflow-hidden"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="w-full">
        <table
          className="w-full text-left border-collapse table-auto"
          style={{ fontSize: 'clamp(9.5px, 0.25vw + 7.5px, 12px)' }}
        >
          <thead>
            <tr
              className="border-b"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-muted)',
              }}
            >
              <th className="py-2 px-1 sm:px-2 w-6 sm:w-8">
                <input
                  type="checkbox"
                  ref={(el) => {
                    if (el) el.indeterminate = isSomeFilteredSelected;
                  }}
                  checked={isAllFilteredSelected}
                  onChange={onSelectAll}
                  className="cursor-pointer"
                  title={isAllFilteredSelected ? 'Deselect all visible' : 'Select all visible'}
                />
              </th>
              {isYtSorting ? (
                <>
                  <th className="py-2 px-1 sm:px-2 font-bold">Company</th>
                  <th className="py-2 px-1 sm:px-2 font-bold">Socials</th>
                  <th className="py-2 px-1 sm:px-2 font-bold">Potential</th>
                  <th className="py-2 px-1 sm:px-2 font-bold">Notes</th>
                  <th className="py-2 px-1 sm:px-2 font-bold text-right">Actions</th>
                </>
              ) : (
                <>
                  <th className="py-2 px-1 sm:px-2 font-bold hidden sm:table-cell">Company</th>
                  <th className="py-2 px-1 sm:px-2 font-bold">Name</th>
                  <th className="py-2 px-1 sm:px-2 font-bold hidden md:table-cell">Designation</th>
                  <th className="py-2 px-1 sm:px-2 font-bold hidden lg:table-cell">Email</th>
                  <th className="py-2 px-1 sm:px-2 font-bold">Socials</th>
                  {!isEditorView && (
                    <th className="py-2 px-1 sm:px-2 font-bold hidden xl:table-cell">ICP Tier</th>
                  )}
                  {!isEditorView && (
                    <th className="py-2 px-1 sm:px-2 font-bold hidden lg:table-cell">Strategy</th>
                  )}
                  {isEditorView && (
                    <th className="py-2 px-1 sm:px-2 font-bold">Assigned</th>
                  )}
                  {isEditorView ? (
                    <th className="py-2 px-1 sm:px-2 font-bold">Edit Status</th>
                  ) : (
                    <th className="py-2 px-1 sm:px-2 font-bold">Mail Status</th>
                  )}
                  {!isEditorView && (
                    <th className="py-2 px-1 sm:px-2 font-bold hidden md:table-cell">LinkedIn Status</th>
                  )}
                  {!isEditorView && (
                    <th className="py-2 px-1 sm:px-2 font-bold">Follow-ups</th>
                  )}
                  {isEditorView && (
                    <th className="py-2 px-1 sm:px-2 font-bold">Links</th>
                  )}
                  <th className="py-2 px-1 sm:px-2 font-bold hidden sm:table-cell">Notes</th>
                  {!isEditorView && (
                    <th className="py-2 px-1 sm:px-2 font-bold text-right">Actions</th>
                  )}
                </>
              )}
            </tr>
          </thead>
          <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
            {paginatedGuests.length === 0 ? (
              <tr>
                <td
                  colSpan={isYtSorting ? 6 : 12}
                  className="p-8 text-center"
                  style={{ color: 'var(--text-muted)' }}
                >
                  No leads found matching current filters. Click &quot;Add Lead&quot; to create your first prospect.
                </td>
              </tr>
            ) : (
              paginatedGuests.map((guest) => {
                const isSelected = selectedIds.includes(guest.id);
                const currentStatus =
                  activeStatuses.find((s) => s.value === guest.status) || activeStatuses[0];

                return (
                  <tr
                    key={guest.id}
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

                    {isYtSorting ? (
                      <>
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
                            {(() => {
                              const getSafeUrl = (raw?: string | null) => {
                                const clean = sanitizeUrlValue(raw);
                                if (!clean) return '';
                                return clean.startsWith('http://') || clean.startsWith('https://') ? clean : `https://${clean}`;
                              };

                              const ytUrl = getSafeUrl(guest.youtube);
                              const liUrl = getSafeUrl(guest.linkedin);
                              const webUrl = getSafeUrl(guest.website);

                              return (
                                <>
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
                                </>
                              );
                            })()}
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
                      </>
                    ) : (
                      <>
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
                            {(() => {
                              const emailCount = guest.email
                                ? guest.email.split(',').map((e) => e.trim()).filter(Boolean).length
                                : 0;
                              return emailCount > 1 ? (
                                <span
                                  className="flex-none text-[9px] font-bold px-1 py-0.5 rounded-full leading-none cursor-pointer"
                                  style={{
                                    backgroundColor: 'rgba(239, 68, 68, 0.12)',
                                    color: '#ef4444',
                                  }}
                                  title={`${emailCount} emails`}
                                  onClick={(e) => { e.stopPropagation(); onEditEmails(guest); }}
                                >
                                  {emailCount}
                                </span>
                              ) : null;
                            })()}

                            {/* Copy button */}
                            {guest.email && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  navigator.clipboard.writeText(guest.email || '');
                                  setCopiedEmailId(guest.id);
                                  setTimeout(() => setCopiedEmailId(null), 1500);
                                }}
                                className="p-0.5 sm:p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer flex-none"
                                title={copiedEmailId === guest.id ? 'Copied!' : 'Copy email'}
                              >
                                <FontAwesomeIcon
                                  icon={copiedEmailId === guest.id ? faCheck : faCopy}
                                  className={`w-2.5 h-2.5 ${copiedEmailId === guest.id ? 'text-[var(--color-primary)]' : ''}`}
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
                            {(() => {
                              const getSafeUrl = (raw?: string | null) => {
                                const clean = sanitizeUrlValue(raw);
                                if (!clean) return '';
                                return clean.startsWith('http://') || clean.startsWith('https://') ? clean : `https://${clean}`;
                              };

                              const ytUrl = getSafeUrl(guest.youtube);
                              const liUrl = getSafeUrl(guest.linkedin);
                              const webUrl = getSafeUrl(guest.website);

                              return (
                                <>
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
                                </>
                              );
                            })()}
                          </div>
                        </td>

                        {/* ICP Tier */}
                        {!isEditorView && (
                          <td className="py-1.5 px-1 sm:px-2 hidden xl:table-cell">
                            <CustomDropdown
                              value={guest.icp_tier || 'unmapped'}
                              options={ICP_TIERS}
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

                        {/* Edit Status */}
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

                        {/* Notes */}
                        <td className="py-1.5 px-1 sm:px-2 hidden sm:table-cell">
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
                            title={guest.notes?.trim() ? guest.notes : isReadOnlyEditorTable ? 'No notes' : 'Click to add notes'}
                          >
                            <FontAwesomeIcon icon={faNoteSticky} style={{ width: '10px', height: '10px' }} />
                            <span>{guest.notes?.trim() ? 'View' : isReadOnlyEditorTable ? 'None' : 'Add'}</span>
                          </button>
                        </td>

                        {/* Actions */}
                        {!isEditorView && (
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
                        )}
                      </>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Footer Summary */}
      <div
        className="flex items-center justify-between p-3 border-t text-[11px]"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-muted)',
        }}
      >
        <span>
          {`Showing ${totalFilteredCount}/${totalSetCount} leads`}
        </span>
        {selectedIds.length > 0 && (
          <span style={{ color: 'var(--color-primary)', fontWeight: 'bold' }}>
            {selectedIds.length} lead(s) selected
          </span>
        )}
      </div>
    </div>
  );
}
