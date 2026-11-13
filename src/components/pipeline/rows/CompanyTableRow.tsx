'use client';

import { YouTubeIcon, LinkedInIcon, WebsiteIcon, SalesNavigatorIcon } from '@/components/icons/BrandIcons';
import React from 'react';
import { Guest } from '@/types/crm';
import {
  BRAND_COLORS,
  sanitizeUrlValue,
} from '@/lib/constants';
import { sanitizeNotesDisplay } from '@/lib/metadataSerializer';
import { detectChannelHost, type ChannelHost } from '@/lib/channelHost';
import { summarizeNotes } from '@/lib/notesSummary';
import { salesNavigatorLink } from '@/lib/salesNavigator';
import {
  SFIcon,
  sfPlayFill,
  sfGlobe,
  sfPencil,
  sfTrash,
  sfPlus,
  sfPerson2,
  sfEnvelope,
  sfPersonCropCircle,
  sfArrowClockwise,
  sfExclamationmarkMagnifyingglass,
} from '@/components/icons';
import { OPPORA_STATUS, OPPORA_STATUS_KEY } from '@/lib/oppora/shared';

export interface CompanyGroup {
  companyKey: string;
  companyName: string;
  industry: string;
  /** Estimated revenue from the imported CSV, e.g. "$10M–$20M"; empty when unknown. */
  revenue?: string;
  /** Employee size from the imported CSV, e.g. "11–50"; empty when unknown. */
  employees?: string;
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
  onEditLead?: (guest: Guest) => void;
  onEditNotes: (guest: Guest) => void;
  onViewCompanyPeople?: (companyName: string) => void;
  /** Opens Find email for the channel's founder or C-level host. */
  onFindHostEmail?: (company: Guest, host: ChannelHost) => void;
}

function CompanyTableRowComponent({
  companyGroup,
  rowIndex,
  isSelected,
  canManageLeads,
  onSelectCompany,
  onUpdateField,
  onDeleteLead,
  onEditLead,
  onEditNotes,
  onViewCompanyPeople,
  onFindHostEmail,
}: CompanyTableRowProps) {
  const {
    companyName,
    industry,
    revenue,
    employees,
    website,
    youtube,
    linkedin,
    people,
    primaryLead,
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

  // The notes' channel host (named, or at least their role) leads the Sales Nav search
  const notesHost = detectChannelHost(sanitizeNotesDisplay(notes), companyName);
  const salesNav = salesNavigatorLink(companyName, employees, notesHost);
  const salesNavUrl = salesNav.url;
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
      <td className="py-2 px-1 sm:px-2 text-center align-middle whitespace-nowrap">
        <span className="font-medium-11 text-[var(--text-muted)]">
          {rowIndex ?? '—'}
        </span>
      </td>

      {/* 1. Company */}
      <td className="py-2 px-1 sm:px-2">
        {/* Long names wrap onto a second line instead of being cut off; the full name also shows on hover. */}
        <div
          className="font-bold-12 text-[var(--text-primary)] leading-snug line-clamp-2 break-words"
          title={companyName}
        >
          {companyName}
        </div>
      </td>

      {/* 2. Industry: up to two lines, so long ones like "Computer and Network Security" read in full */}
      <td className="py-2 px-1 sm:px-2">
        <div
          className={`font-medium-12 leading-snug line-clamp-2 break-words ${industry ? 'text-[var(--text-secondary)]' : 'text-[var(--text-muted)]'}`}
          title={industry || undefined}
        >
          {industry || '—'}
        </div>
      </td>

      {/* 3. Socials (YouTube, LinkedIn, Website) */}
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
              <YouTubeIcon className="w-4 h-4" />
            </a>
          ) : (
            <div className="w-5 h-5 flex items-center justify-center opacity-25 text-[var(--text-muted)]">
              <YouTubeIcon className="w-4 h-4" />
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
              <LinkedInIcon className="w-4 h-4" />
            </a>
          ) : (
            <div className="w-5 h-5 flex items-center justify-center opacity-25 text-[var(--text-muted)]">
              <LinkedInIcon className="w-4 h-4" />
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
              <WebsiteIcon className="w-4 h-4" />
            </a>
          ) : (
            <div className="w-5 h-5 flex items-center justify-center opacity-25 text-[var(--text-muted)]">
              <WebsiteIcon className="w-4 h-4" />
            </div>
          )}
        </div>
      </td>

      {/* Sales Navigator: one icon; opens the search for the notes' host, or the likely buyers for the company's size */}
      <td className="py-2 px-1 sm:px-2 w-[64px] min-w-[64px] text-center">
        {salesNavUrl ? (
          <a
            href={salesNavUrl}
            target="_blank"
            rel="noreferrer"
            className="relative inline-flex items-center justify-center w-[26px] h-[26px] rounded-[7px] transition-[transform,background-color] duration-150 hover:bg-[rgba(10,102,194,0.08)] active:scale-95"
            style={{ color: BRAND_COLORS.linkedin }}
            title={`Open Sales Navigator: ${salesNav.who} at ${companyName}${salesNav.source === 'size' && employees ? ` (${employees} staff)` : ''}`}
            aria-label={`Open Sales Navigator for ${companyName}`}
          >
            <SalesNavigatorIcon className="w-[18px] h-[18px]" />
            {salesNav.source === 'notes_name' && (
              // Small green dot: the search goes straight to the host named in the notes
              <span className="absolute top-0.5 right-0.5 w-2 h-2 rounded-full border-2" style={{ backgroundColor: '#16a34a', borderColor: 'var(--bg-surface)' }} />
            )}
          </a>
        ) : (
          <span className="font-medium-12 text-[var(--text-muted)]">—</span>
        )}
      </td>

      {/* 4. Revenue (estimated, from the imported CSV) */}
      <td className="py-2 px-1 sm:px-2 min-w-[90px]">
        <span
          className={`font-medium-12 whitespace-nowrap tabular-nums ${revenue ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'}`}
          title={revenue ? `Estimated revenue: ${revenue}` : 'No revenue in the imported data'}
        >
          {revenue || '—'}
        </span>
      </td>

      {/* 5. Employees (size band from the imported CSV) */}
      <td className="py-2 px-1 sm:px-2 min-w-[78px]">
        <span
          className={`font-medium-12 whitespace-nowrap tabular-nums ${employees ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'}`}
          title={employees ? `Employees: ${employees}` : 'No employee size in the imported data'}
        >
          {employees || '—'}
        </span>
      </td>

      {/* 6. Campaign Stats (Two horizontally aligned checkboxes: Email & LinkedIn) */}
      <td className="py-1.5 px-1 sm:px-2 w-[96px] min-w-[96px]">
        <div className="flex flex-col items-start gap-0.5">
          {/* Email Checkbox */}
          <label
            className={`flex items-center gap-1 font-medium-11 select-none px-1.5 py-0.5 rounded-[var(--radius-xs)] transition-colors ${canManageLeads ? 'cursor-pointer hover:bg-[var(--bg-surface-hover)]' : 'cursor-not-allowed opacity-60'}`}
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
            
            <span>Email</span>
          </label>

          {/* LinkedIn Checkbox */}
          <label
            className={`flex items-center gap-1 font-medium-11 select-none px-1.5 py-0.5 rounded-[var(--radius-xs)] transition-colors ${canManageLeads ? 'cursor-pointer hover:bg-[var(--bg-surface-hover)]' : 'cursor-not-allowed opacity-60'}`}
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
            
            <span>LinkedIn</span>
          </label>
        </div>
      </td>

      {/* 7. Notes: one compact line. Founder / C-level host pill, the line worth scanning, View. */}
      <td className="py-2 px-1 sm:px-2 min-w-[180px]">
        {(() => {
          const displayNotes = sanitizeNotesDisplay(notes);
          // The YT sorting review found a founder or C-level executive hosting the channel.
          const host = notesHost;
          const hostLabel = host
            ? `${host.kind === 'founder' ? 'Founder-led' : 'C-level led'}${host.confidence === 'likely' ? ' (likely, not confirmed)' : ''}` +
              `${host.name ? `: ${host.name}${host.title ? `, ${host.title}` : ''}` : host.title ? `: ${host.title}` : ''}. ` +
              `In Find People, search: ${host.searchTitles.join(', ')}.`
            : '';
          const summary = summarizeNotes(displayNotes);
          const pillText = host
            ? `${host.kind === 'founder' ? 'Founder' : 'C-level'}${host.confidence === 'likely' ? ' · likely' : ''}`
            : '';
          const lineText = summary.line || summary.type || displayNotes;
          return (
            <div
              onClick={() => onEditNotes(primaryLead)}
              className="flex items-center gap-1.5 w-full p-1 rounded-[var(--radius-sm)] border cursor-pointer transition-colors hover:bg-[var(--bg-surface-hover)]"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
              title={displayNotes ? displayNotes : 'Click to add notes'}
            >
              {host && (
                <span
                  role="img"
                  aria-label={hostLabel}
                  title={hostLabel}
                  className="flex-none inline-flex items-center gap-1 h-5 px-1.5 ml-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap"
                  style={
                    host.confidence === 'confirmed'
                      ? { backgroundColor: 'rgba(22, 163, 74, 0.12)', color: '#15803d' }
                      : { border: '1px solid rgba(22, 163, 74, 0.45)', color: '#15803d' }
                  }
                >
                  <span className="w-1.5 h-1.5 rounded-full flex-none" style={{ backgroundColor: 'currentColor' }} />
                  {pillText}
                </span>
              )}
              {/* w-0 + flex-1: the text fills the free space but never widens the table */}
              <span
                className={`w-0 flex-1 truncate text-[11px] ${host ? '' : 'pl-1.5'} ${displayNotes ? '' : 'italic'}`}
                style={{ color: displayNotes ? 'var(--text-secondary)' : 'var(--text-muted)' }}
              >
                {displayNotes ? lineText : 'No notes added'}
              </span>
              {host && onFindHostEmail && canManageLeads && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onFindHostEmail(primaryLead, host);
                  }}
                  className="flex-none h-5 w-5 inline-flex items-center justify-center rounded-[var(--radius-xs)] text-[#16a34a] hover:bg-[rgba(22,163,74,0.12)] transition-colors cursor-pointer"
                  title={`Find ${host.name ? `${host.name}'s` : "the host's"} email`}
                  aria-label={`Find ${host.name ? `${host.name}'s` : "the host's"} email for ${companyName}`}
                >
                  <SFIcon icon={sfEnvelope} className="w-3.5 h-3.5" />
                </button>
              )}
              {displayNotes ? (
                <span
                  className="flex-none h-5 px-2 inline-flex items-center text-[10.5px] font-bold rounded-[var(--radius-xs)]"
                  style={{ backgroundColor: 'var(--color-primary)', color: 'var(--color-button-text)' }}
                >
                  View
                </span>
              ) : (
                <span
                  className="flex-none h-5 px-2 inline-flex items-center gap-1 text-[10.5px] font-semibold rounded-[var(--radius-xs)] border"
                  style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
                >
                  <SFIcon icon={sfPlus} className="w-2.5 h-2.5" />
                  Add
                </span>
              )}
            </div>
          );
        })()}
      </td>

      {/* 8. Action: People (with count), Edit, Delete as equal 26px buttons */}
      <td className="py-2 px-1 sm:px-2 text-right w-[104px] min-w-[104px]">
        <div className="flex items-center justify-end gap-1">
          {(() => {
            const coLower = (companyName || '').trim().toLowerCase();
            const actualPeopleCount = people.filter((p) => {
              const pName = (p.name || '').trim().toLowerCase();
              const pCo = (p.company || '').trim().toLowerCase();
              // A POC MUST have a real person name that is not empty and not equal to the company name
              return Boolean(pName && pName !== coLower && (!pCo || pName !== pCo));
            }).length;
            const box =
              'h-[26px] min-w-[26px] px-1.5 inline-flex items-center justify-center gap-1 rounded-[7px] border text-[11.5px] font-semibold tabular-nums transition-colors';

            if (actualPeopleCount === 0) {
              // No people yet. Shows the last Find People result: searching, failed, or searched and nobody found (red).
              const opporaStatus = primaryLead?.raw_data?.[OPPORA_STATUS_KEY];
              const isSearching = opporaStatus === OPPORA_STATUS.searching;
              const isFailed = opporaStatus === OPPORA_STATUS.failed;
              const searchedEmpty = Boolean(opporaStatus) && !isSearching && !isFailed;
              const label = !opporaStatus
                ? 'No people yet. Use Find People or Find by Name.'
                : isSearching
                  ? 'Find People is searching this company'
                  : isFailed
                    ? 'Find People failed for this company. You can run it again.'
                    : `Searched: ${opporaStatus === OPPORA_STATUS.noVerifiedContact || opporaStatus === OPPORA_STATUS.nobodyFound ? opporaStatus : 'no people left'}`;
              return (
                <span
                  className={box}
                  title={label}
                  aria-label={label}
                  role="img"
                  style={{
                    backgroundColor: searchedEmpty ? 'rgba(220, 38, 38, 0.06)' : 'var(--bg-surface)',
                    borderColor: searchedEmpty ? 'rgba(220, 38, 38, 0.3)' : isFailed ? 'rgba(217, 119, 6, 0.35)' : 'var(--border-subtle)',
                    color: searchedEmpty ? '#dc2626' : isFailed ? '#d97706' : 'var(--text-muted)',
                  }}
                >
                  <SFIcon
                    icon={isSearching ? sfArrowClockwise : isFailed ? sfExclamationmarkMagnifyingglass : sfPerson2}
                    className={`w-3.5 h-3.5${isSearching ? ' animate-spin' : ''}`}
                  />
                  {!isSearching && !isFailed && <span>0</span>}
                </span>
              );
            }

            return (
              <button
                type="button"
                onClick={() => onViewCompanyPeople && onViewCompanyPeople(companyName)}
                className={`${box} cursor-pointer text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]`}
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                title={`View people for ${companyName} (${actualPeopleCount} person/people)`}
              >
                <SFIcon icon={sfPerson2} className="w-3.5 h-3.5" />
                <span>{actualPeopleCount}</span>
              </button>
            );
          })()}

          {canManageLeads && onEditLead && (
            <button
              type="button"
              onClick={() => onEditLead(primaryLead)}
              className="w-[26px] h-[26px] inline-flex items-center justify-center rounded-[7px] border text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
              title={`Edit ${companyName}`}
            >
              <SFIcon icon={sfPencil} className="w-3.5 h-3.5" />
            </button>
          )}

          {canManageLeads && (
            <button
              type="button"
              onClick={() => onDeleteLead(primaryLead.id)}
              className="w-[26px] h-[26px] inline-flex items-center justify-center rounded-[7px] border text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
              title={`Delete ${companyName}`}
            >
              <SFIcon icon={sfTrash} className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </td>
    </tr>
  );
}

export const CompanyTableRow = React.memo(CompanyTableRowComponent);
