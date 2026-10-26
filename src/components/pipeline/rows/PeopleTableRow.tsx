'use client';

import React, { useState } from 'react';
import { Guest } from '@/types/crm';
import { BRAND_COLORS, sanitizeUrlValue } from '@/lib/constants';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faCopy,
  faCheck,
  faGlobe,
  faEnvelope,
  faPenToSquare,
  faTrashCan,
  faNoteSticky,
} from '@fortawesome/free-solid-svg-icons';
import { faYoutube, faLinkedin } from '@fortawesome/free-brands-svg-icons';
import dynamic from 'next/dynamic';

const LeadNotesModal = dynamic(() => import('@/components/pipeline/LeadNotesModal'), { ssr: false });

import { CompanyGroup } from './CompanyTableRow';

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
  companyGroup?: CompanyGroup;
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
  companyGroup,
}: PeopleTableRowProps) {
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [isEmailHovered, setIsEmailHovered] = useState(false);
  const [activeModalField, setActiveModalField] = useState<{
    key: string;
    label: string;
    placeholder: string;
  } | null>(null);

  const getSafeUrl = (raw?: string | null) => {
    const clean = sanitizeUrlValue(raw);
    if (!clean) return '';
    return clean.startsWith('http://') || clean.startsWith('https://') ? clean : `https://${clean}`;
  };

  const ytUrl = getSafeUrl(guest.youtube);
  const liUrl = getSafeUrl(guest.linkedin);
  const webUrl = getSafeUrl(guest.website);

  // Company Socials (derived from the company record / companyGroup)
  const compYtUrl = getSafeUrl(companyGroup?.youtube);
  const compLiUrl = getSafeUrl(companyGroup?.linkedin);
  const compWebUrl = getSafeUrl(companyGroup?.website);

  const emailCount = guest.email
    ? guest.email.split(',').map((e) => e.trim()).filter(Boolean).length
    : 0;

  return (
    <>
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
      <td className="py-2 px-1 sm:px-2 w-[160px] min-w-[145px]">
        <div
          className="font-bold-12 text-[var(--text-primary)] leading-tight truncate"
          style={{
            maxWidth: '150px',
          }}
          title={guest.company || ''}
        >
          {guest.company || '—'}
        </div>
      </td>

      {/* 2. Company Socials */}
      <td className="py-2 px-1 sm:px-2 w-[80px] min-w-[75px]">
        <div className="flex items-center gap-1.5">
          {/* Company YouTube */}
          {compYtUrl ? (
            <a
              href={compYtUrl}
              target="_blank"
              rel="noreferrer"
              title="Company YouTube"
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

          {/* Company LinkedIn */}
          {compLiUrl ? (
            <a
              href={compLiUrl}
              target="_blank"
              rel="noreferrer"
              title="Company LinkedIn"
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

          {/* Company Website */}
          {compWebUrl ? (
            <a
              href={compWebUrl}
              target="_blank"
              rel="noreferrer"
              title="Company Website"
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

      {/* 3. Name */}
      <td className="py-2 px-1 sm:px-2 w-[120px] min-w-[110px]">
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
                maxWidth: '110px',
              }}
              title={displayName}
            >
              {displayName}
            </div>
          );
        })()}
      </td>

      {/* 4. Designation (Slightly increased width) */}
      <td className="py-2 px-1 sm:px-2 w-[115px] min-w-[105px]">
        <div
          className="font-medium-12 text-[var(--text-secondary)] leading-tight truncate"
          style={{
            maxWidth: '110px',
          }}
          title={guest.role || ''}
        >
          {guest.role || '—'}
        </div>
      </td>

      {/* 5. Social (Person's LinkedIn & Email with hover tooltip + copy button) */}
      <td className="py-2 px-1 sm:px-2 w-[100px] min-w-[95px]">
        <div className="flex items-center gap-2">
          {/* LinkedIn Icon */}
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

          {/* Mail Icon with Hover Tooltip + Icon morph to Copy on Hover */}
          {guest.email ? (
            <div
              className="relative flex items-center"
              onMouseEnter={() => setIsEmailHovered(true)}
              onMouseLeave={() => setIsEmailHovered(false)}
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  navigator.clipboard.writeText(guest.email || '');
                  setCopiedEmail(true);
                  setTimeout(() => setCopiedEmail(false), 1500);
                }}
                className="w-5 h-5 flex items-center justify-center rounded hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer text-[var(--text-secondary)] hover:text-[var(--color-primary)]"
                title="Click to copy email"
              >
                {copiedEmail ? (
                  <FontAwesomeIcon
                    icon={faCheck}
                    className="w-3.5 h-3.5 text-emerald-500 animate-in zoom-in-75 duration-75"
                  />
                ) : isEmailHovered ? (
                  <FontAwesomeIcon
                    icon={faCopy}
                    className="w-3.5 h-3.5 text-emerald-500"
                  />
                ) : (
                  <FontAwesomeIcon
                    icon={faEnvelope}
                    className="w-3.5 h-3.5 text-[var(--text-secondary)]"
                  />
                )}
              </button>

              {/* Instant Hover Tooltip Card (shows only when hovered) */}
              {isEmailHovered && (
                <div
                  className="absolute left-1/2 -translate-x-1/2 bottom-full mb-1.5 flex flex-col gap-1 p-2 rounded-[var(--radius-sm)] shadow-xl z-50 pointer-events-auto border whitespace-nowrap"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    minWidth: '160px',
                    maxWidth: '280px',
                  }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-caps-bold text-[var(--text-muted)] uppercase tracking-wider">
                      {emailCount > 1 ? `Email (${emailCount})` : 'Email'}
                    </span>
                    {copiedEmail && (
                      <span className="text-[10px] font-semibold text-emerald-500 flex items-center gap-1">
                        <FontAwesomeIcon icon={faCheck} className="w-2.5 h-2.5" />
                        Copied!
                      </span>
                    )}
                  </div>

                  <div
                    className="font-mono text-xs truncate select-text px-1 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--text-primary)] cursor-pointer hover:text-[var(--color-primary)] transition-colors"
                    title="Click to copy"
                    onClick={(e) => {
                      e.stopPropagation();
                      navigator.clipboard.writeText(guest.email || '');
                      setCopiedEmail(true);
                      setTimeout(() => setCopiedEmail(false), 1500);
                    }}
                  >
                    {guest.email}
                  </div>

                  {emailCount > 1 && onEditEmails && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onEditEmails(guest);
                      }}
                      className="text-[10px] text-left text-[var(--color-primary)] hover:underline pt-0.5 cursor-pointer font-medium"
                    >
                      Manage all {emailCount} emails →
                    </button>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div
              className="w-5 h-5 flex items-center justify-center opacity-25 text-[var(--text-muted)]"
              title="No email available"
            >
              <FontAwesomeIcon icon={faEnvelope} className="w-3.5 h-3.5" />
            </div>
          )}
        </div>
      </td>

      {/* 6. Subject 1 */}
      {(() => {
        const val = guest.raw_data?.['Subject 1'] ?? guest.raw_data?.['subject_1'] ?? guest.raw_data?.['Mail Subject'] ?? guest.raw_data?.['mail_subject'] ?? guest.raw_data?.['Subject'] ?? guest.raw_data?.['subject'] ?? '';

        return (
          <td className="py-2 px-1 sm:px-2 min-w-[160px]">
            <div
              onClick={() => setActiveModalField({
                key: 'Subject 1',
                label: 'Subject 1',
                placeholder: 'Enter Subject 1...',
              })}
              className="flex items-center justify-between gap-1 p-1 rounded-[var(--radius-sm)] border cursor-pointer transition-all hover:bg-[var(--bg-surface-hover)] group w-full min-w-[150px] max-w-[280px]"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-subtle)',
              }}
              title={val || 'Click to view / edit Subject 1'}
            >
              <span
                className={`truncate flex-1 min-w-0 pl-1.5 text-xs ${
                  val ? 'font-medium text-[var(--text-primary)]' : 'italic text-[var(--text-muted)] font-regular-11'
                }`}
              >
                {val || 'Add Subject 1...'}
              </span>
              <span
                className="h-5 px-1.5 flex items-center justify-center gap-1 text-[10px] font-bold rounded-[var(--radius-xs)] flex-none"
                style={{
                  backgroundColor: val ? 'var(--color-primary)' : 'var(--bg-surface)',
                  color: val ? 'var(--color-button-text)' : 'var(--text-secondary)',
                  border: val ? 'none' : '1px solid var(--border-subtle)',
                }}
              >
                <FontAwesomeIcon icon={faNoteSticky} className="w-2 h-2 opacity-80" />
                <span>{val ? 'View' : 'Add'}</span>
              </span>
            </div>
          </td>
        );
      })()}

      {/* 7. Subject 2 */}
      {(() => {
        const val = guest.raw_data?.['Subject 2'] ?? guest.raw_data?.['subject_2'] ?? '';

        return (
          <td className="py-2 px-1 sm:px-2 min-w-[160px]">
            <div
              onClick={() => setActiveModalField({
                key: 'Subject 2',
                label: 'Subject 2',
                placeholder: 'Enter Subject 2...',
              })}
              className="flex items-center justify-between gap-1 p-1 rounded-[var(--radius-sm)] border cursor-pointer transition-all hover:bg-[var(--bg-surface-hover)] group w-full min-w-[150px] max-w-[280px]"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-subtle)',
              }}
              title={val || 'Click to view / edit Subject 2'}
            >
              <span
                className={`truncate flex-1 min-w-0 pl-1.5 text-xs ${
                  val ? 'font-medium text-[var(--text-primary)]' : 'italic text-[var(--text-muted)] font-regular-11'
                }`}
              >
                {val || 'Add Subject 2...'}
              </span>
              <span
                className="h-5 px-1.5 flex items-center justify-center gap-1 text-[10px] font-bold rounded-[var(--radius-xs)] flex-none"
                style={{
                  backgroundColor: val ? 'var(--color-primary)' : 'var(--bg-surface)',
                  color: val ? 'var(--color-button-text)' : 'var(--text-secondary)',
                  border: val ? 'none' : '1px solid var(--border-subtle)',
                }}
              >
                <FontAwesomeIcon icon={faNoteSticky} className="w-2 h-2 opacity-80" />
                <span>{val ? 'View' : 'Add'}</span>
              </span>
            </div>
          </td>
        );
      })()}

      {/* 8. Subject 3 */}
      {(() => {
        const val = guest.raw_data?.['Subject 3'] ?? guest.raw_data?.['subject_3'] ?? '';

        return (
          <td className="py-2 px-1 sm:px-2 min-w-[160px]">
            <div
              onClick={() => setActiveModalField({
                key: 'Subject 3',
                label: 'Subject 3',
                placeholder: 'Enter Subject 3...',
              })}
              className="flex items-center justify-between gap-1 p-1 rounded-[var(--radius-sm)] border cursor-pointer transition-all hover:bg-[var(--bg-surface-hover)] group w-full min-w-[150px] max-w-[280px]"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-subtle)',
              }}
              title={val || 'Click to view / edit Subject 3'}
            >
              <span
                className={`truncate flex-1 min-w-0 pl-1.5 text-xs ${
                  val ? 'font-medium text-[var(--text-primary)]' : 'italic text-[var(--text-muted)] font-regular-11'
                }`}
              >
                {val || 'Add Subject 3...'}
              </span>
              <span
                className="h-5 px-1.5 flex items-center justify-center gap-1 text-[10px] font-bold rounded-[var(--radius-xs)] flex-none"
                style={{
                  backgroundColor: val ? 'var(--color-primary)' : 'var(--bg-surface)',
                  color: val ? 'var(--color-button-text)' : 'var(--text-secondary)',
                  border: val ? 'none' : '1px solid var(--border-subtle)',
                }}
              >
                <FontAwesomeIcon icon={faNoteSticky} className="w-2 h-2 opacity-80" />
                <span>{val ? 'View' : 'Add'}</span>
              </span>
            </div>
          </td>
        );
      })()}

      {/* 9. Email 1 */}
      {(() => {
        const val = guest.raw_data?.['Email 1'] ?? guest.raw_data?.['email_1'] ?? guest.raw_data?.['Mail Outreach'] ?? guest.raw_data?.['mail_outreach'] ?? guest.mail_body ?? '';

        return (
          <td className="py-2 px-1 sm:px-2 min-w-[180px]">
            <div
              onClick={() => setActiveModalField({
                key: 'Email 1',
                label: 'Email 1',
                placeholder: 'Write or paste Email 1 outreach copy, pitch, talking points...',
              })}
              className="flex items-center justify-between gap-1 p-1 rounded-[var(--radius-sm)] border cursor-pointer transition-all hover:bg-[var(--bg-surface-hover)] group w-full min-w-[160px] max-w-[300px]"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-subtle)',
              }}
              title={val || 'Click to view / edit Email 1'}
            >
              <span
                className={`truncate flex-1 min-w-0 pl-1.5 text-xs ${
                  val ? 'font-medium text-[var(--text-primary)]' : 'italic text-[var(--text-muted)] font-regular-11'
                }`}
              >
                {val || 'Add Email 1...'}
              </span>
              <span
                className="h-5 px-1.5 flex items-center justify-center gap-1 text-[10px] font-bold rounded-[var(--radius-xs)] flex-none"
                style={{
                  backgroundColor: val ? 'var(--color-primary)' : 'var(--bg-surface)',
                  color: val ? 'var(--color-button-text)' : 'var(--text-secondary)',
                  border: val ? 'none' : '1px solid var(--border-subtle)',
                }}
              >
                <FontAwesomeIcon icon={faNoteSticky} className="w-2 h-2 opacity-80" />
                <span>{val ? 'View' : 'Add'}</span>
              </span>
            </div>
          </td>
        );
      })()}

      {/* 10. Email 2 */}
      {(() => {
        const val = guest.raw_data?.['Email 2'] ?? guest.raw_data?.['email_2'] ?? guest.raw_data?.['Mail Follow Up-1'] ?? guest.raw_data?.['mail_follow_up_1'] ?? '';

        return (
          <td className="py-2 px-1 sm:px-2 min-w-[180px]">
            <div
              onClick={() => setActiveModalField({
                key: 'Email 2',
                label: 'Email 2',
                placeholder: 'Write or paste Email 2 follow up copy...',
              })}
              className="flex items-center justify-between gap-1 p-1 rounded-[var(--radius-sm)] border cursor-pointer transition-all hover:bg-[var(--bg-surface-hover)] group w-full min-w-[160px] max-w-[300px]"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-subtle)',
              }}
              title={val || 'Click to view / edit Email 2'}
            >
              <span
                className={`truncate flex-1 min-w-0 pl-1.5 text-xs ${
                  val ? 'font-medium text-[var(--text-primary)]' : 'italic text-[var(--text-muted)] font-regular-11'
                }`}
              >
                {val || 'Add Email 2...'}
              </span>
              <span
                className="h-5 px-1.5 flex items-center justify-center gap-1 text-[10px] font-bold rounded-[var(--radius-xs)] flex-none"
                style={{
                  backgroundColor: val ? 'var(--color-primary)' : 'var(--bg-surface)',
                  color: val ? 'var(--color-button-text)' : 'var(--text-secondary)',
                  border: val ? 'none' : '1px solid var(--border-subtle)',
                }}
              >
                <FontAwesomeIcon icon={faNoteSticky} className="w-2 h-2 opacity-80" />
                <span>{val ? 'View' : 'Add'}</span>
              </span>
            </div>
          </td>
        );
      })()}

      {/* 11. Email 3 */}
      {(() => {
        const val = guest.raw_data?.['Email 3'] ?? guest.raw_data?.['email_3'] ?? guest.raw_data?.['Mail Follow Up-2'] ?? guest.raw_data?.['mail_follow_up_2'] ?? '';

        return (
          <td className="py-2 px-1 sm:px-2 min-w-[180px]">
            <div
              onClick={() => setActiveModalField({
                key: 'Email 3',
                label: 'Email 3',
                placeholder: 'Write or paste Email 3 follow up copy...',
              })}
              className="flex items-center justify-between gap-1 p-1 rounded-[var(--radius-sm)] border cursor-pointer transition-all hover:bg-[var(--bg-surface-hover)] group w-full min-w-[160px] max-w-[300px]"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-subtle)',
              }}
              title={val || 'Click to view / edit Email 3'}
            >
              <span
                className={`truncate flex-1 min-w-0 pl-1.5 text-xs ${
                  val ? 'font-medium text-[var(--text-primary)]' : 'italic text-[var(--text-muted)] font-regular-11'
                }`}
              >
                {val || 'Add Email 3...'}
              </span>
              <span
                className="h-5 px-1.5 flex items-center justify-center gap-1 text-[10px] font-bold rounded-[var(--radius-xs)] flex-none"
                style={{
                  backgroundColor: val ? 'var(--color-primary)' : 'var(--bg-surface)',
                  color: val ? 'var(--color-button-text)' : 'var(--text-secondary)',
                  border: val ? 'none' : '1px solid var(--border-subtle)',
                }}
              >
                <FontAwesomeIcon icon={faNoteSticky} className="w-2 h-2 opacity-80" />
                <span>{val ? 'View' : 'Add'}</span>
              </span>
            </div>
          </td>
        );
      })()}

      {/* 12. Email 4 */}
      {(() => {
        const val = guest.raw_data?.['Email 4'] ?? guest.raw_data?.['email_4'] ?? '';

        return (
          <td className="py-2 px-1 sm:px-2 min-w-[180px]">
            <div
              onClick={() => setActiveModalField({
                key: 'Email 4',
                label: 'Email 4',
                placeholder: 'Write or paste Email 4 follow up copy...',
              })}
              className="flex items-center justify-between gap-1 p-1 rounded-[var(--radius-sm)] border cursor-pointer transition-all hover:bg-[var(--bg-surface-hover)] group w-full min-w-[160px] max-w-[300px]"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-subtle)',
              }}
              title={val || 'Click to view / edit Email 4'}
            >
              <span
                className={`truncate flex-1 min-w-0 pl-1.5 text-xs ${
                  val ? 'font-medium text-[var(--text-primary)]' : 'italic text-[var(--text-muted)] font-regular-11'
                }`}
              >
                {val || 'Add Email 4...'}
              </span>
              <span
                className="h-5 px-1.5 flex items-center justify-center gap-1 text-[10px] font-bold rounded-[var(--radius-xs)] flex-none"
                style={{
                  backgroundColor: val ? 'var(--color-primary)' : 'var(--bg-surface)',
                  color: val ? 'var(--color-button-text)' : 'var(--text-secondary)',
                  border: val ? 'none' : '1px solid var(--border-subtle)',
                }}
              >
                <FontAwesomeIcon icon={faNoteSticky} className="w-2 h-2 opacity-80" />
                <span>{val ? 'View' : 'Add'}</span>
              </span>
            </div>
          </td>
        );
      })()}

      {/* 13. Email 5 */}
      {(() => {
        const val = guest.raw_data?.['Email 5'] ?? guest.raw_data?.['email_5'] ?? '';

        return (
          <td className="py-2 px-1 sm:px-2 min-w-[180px]">
            <div
              onClick={() => setActiveModalField({
                key: 'Email 5',
                label: 'Email 5',
                placeholder: 'Write or paste Email 5 follow up copy...',
              })}
              className="flex items-center justify-between gap-1 p-1 rounded-[var(--radius-sm)] border cursor-pointer transition-all hover:bg-[var(--bg-surface-hover)] group w-full min-w-[160px] max-w-[300px]"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-subtle)',
              }}
              title={val || 'Click to view / edit Email 5'}
            >
              <span
                className={`truncate flex-1 min-w-0 pl-1.5 text-xs ${
                  val ? 'font-medium text-[var(--text-primary)]' : 'italic text-[var(--text-muted)] font-regular-11'
                }`}
              >
                {val || 'Add Email 5...'}
              </span>
              <span
                className="h-5 px-1.5 flex items-center justify-center gap-1 text-[10px] font-bold rounded-[var(--radius-xs)] flex-none"
                style={{
                  backgroundColor: val ? 'var(--color-primary)' : 'var(--bg-surface)',
                  color: val ? 'var(--color-button-text)' : 'var(--text-secondary)',
                  border: val ? 'none' : '1px solid var(--border-subtle)',
                }}
              >
                <FontAwesomeIcon icon={faNoteSticky} className="w-2 h-2 opacity-80" />
                <span>{val ? 'View' : 'Add'}</span>
              </span>
            </div>
          </td>
        );
      })()}

      {/* 10. Action (Edit button + Delete button) */}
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

    {/* Full Text Notes/Paragraph Modal */}
    {activeModalField && (
      <LeadNotesModal
        isOpen={!!activeModalField}
        leadName={guest.name || 'Prospect'}
        leadCompany={guest.company}
        title={activeModalField.label}
        fieldLabel={activeModalField.label}
        placeholder={activeModalField.placeholder}
        initialNotes={(guest.raw_data?.[activeModalField.key] ?? ((activeModalField.key === 'Email 1' || activeModalField.key === 'Mail Outreach') ? guest.mail_body : '')) || ''}
        readOnly={!canManageLeads}
        onClose={() => setActiveModalField(null)}
        onSave={async (text) => {
          const updatedRaw = { ...(guest.raw_data || {}), [activeModalField.key]: text };
          onUpdateField(guest.id, 'raw_data', updatedRaw);
          if (activeModalField.key === 'Email 1' || activeModalField.key === 'Mail Outreach') {
            onUpdateField(guest.id, 'mail_body', text);
          }
        }}
      />
    )}
  </>
  );
}

export const PeopleTableRow = React.memo(PeopleTableRowComponent);
