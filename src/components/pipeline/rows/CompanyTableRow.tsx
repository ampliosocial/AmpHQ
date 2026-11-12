'use client';

import { YouTubeIcon, LinkedInIcon, WebsiteIcon } from '@/components/icons/BrandIcons';
import React from 'react';
import { Guest } from '@/types/crm';
import {
  BRAND_COLORS,
  sanitizeUrlValue,
} from '@/lib/constants';
import { sanitizeNotesDisplay } from '@/lib/metadataSerializer';
import { detectChannelHost, type ChannelHost } from '@/lib/channelHost';
import { summarizeNotes } from '@/lib/notesSummary';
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
          style={{
            maxWidth: 'clamp(130px, 13vw, 220px)',
          }}
          title={companyName}
        >
          {companyName}
        </div>
      </td>

      {/* 2. Industry */}
      <td className="py-2 px-1 sm:px-2">
        <div
          className="font-medium-12 text-[var(--text-secondary)] leading-tight truncate"
          style={{
            maxWidth: 'clamp(70px, 7vw, 100px)',
          }}
          title={industry}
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

      {/* 7. Notes: channel type (with the founder / C-level host) + the line worth scanning */}
      <td className="py-2 px-1 sm:px-2 min-w-[240px]">
        {(() => {
          const displayNotes = sanitizeNotesDisplay(notes);
          // The YT sorting review found a founder or C-level executive hosting the channel.
          const host = detectChannelHost(displayNotes, companyName);
          const hostLabel = host
            ? `${host.kind === 'founder' ? 'Founder-led' : 'C-level led'}${host.confidence === 'likely' ? ' (likely, not confirmed)' : ''}` +
              `${host.name ? `: ${host.name}${host.title ? `, ${host.title}` : ''}` : host.title ? `: ${host.title}` : ''}. ` +
              `In Find People, search: ${host.searchTitles.join(', ')}.`
            : '';
          const summary = summarizeNotes(displayNotes);
          const typeText = summary.type || (host ? (host.kind === 'founder' ? 'Founder-led' : 'C-level led') : '');
          const hostName = host ? host.name || host.title || '' : '';
          return (
            <div
              onClick={() => onEditNotes(primaryLead)}
              className="flex items-center gap-2.5 w-full rounded-[var(--radius-md)] border pl-3 pr-2 py-1.5 cursor-pointer transition-colors hover:bg-[var(--bg-surface-hover)]"
              // A capped width lets long notes truncate instead of stretching the table
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', maxWidth: 'clamp(240px, 26vw, 460px)' }}
              title={displayNotes ? displayNotes : 'Click to add notes'}
            >
              <div className="flex-1 min-w-0">
                {displayNotes ? (
                  <>
                    <div className="flex items-center gap-1.5 min-w-0 text-[11.5px] leading-snug">
                      {typeText && <span className="font-semibold text-[var(--text-primary)] flex-none">{typeText}</span>}
                      {host && hostName ? (
                        <span
                          role="img"
                          aria-label={hostLabel}
                          title={hostLabel}
                          className="inline-flex items-center gap-1 min-w-0 px-1.5 rounded-full text-[10.5px] font-semibold"
                          style={
                            host.confidence === 'confirmed'
                              ? { backgroundColor: 'rgba(22, 163, 74, 0.12)', color: '#15803d' }
                              : { border: '1px solid rgba(22, 163, 74, 0.45)', color: '#15803d' }
                          }
                        >
                          <span className="w-1.5 h-1.5 rounded-full flex-none" style={{ backgroundColor: 'currentColor' }} />
                          <span className="truncate">
                            {hostName}
                            {host.confidence === 'likely' ? ' · likely' : ''}
                          </span>
                        </span>
                      ) : (
                        summary.detail && <span className="truncate text-[var(--text-secondary)]">· {summary.detail}</span>
                      )}
                    </div>
                    {summary.line && (
                      <div className="truncate text-[12px] leading-snug mt-0.5 text-[var(--text-secondary)]">{summary.line}</div>
                    )}
                  </>
                ) : (
                  <span className="text-[11.5px] italic text-[var(--text-muted)]">No notes added</span>
                )}
              </div>
              <div className="flex items-center gap-1.5 flex-none">
                {host && onFindHostEmail && canManageLeads && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onFindHostEmail(primaryLead, host);
                    }}
                    className="h-[26px] px-2 inline-flex items-center gap-1 rounded-[7px] border text-[11.5px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer"
                    style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                    title={`Find ${host.name ? `${host.name}'s` : "the host's"} email`}
                    aria-label={`Find ${host.name ? `${host.name}'s` : "the host's"} email for ${companyName}`}
                  >
                    <SFIcon icon={sfEnvelope} className="w-3.5 h-3.5" />
                    Email
                  </button>
                )}
                {displayNotes ? (
                  <span
                    className="h-[26px] px-2.5 inline-flex items-center rounded-[7px] text-[11.5px] font-semibold"
                    style={{ backgroundColor: 'var(--color-primary)', color: 'var(--color-button-text)' }}
                  >
                    View
                  </span>
                ) : (
                  <span
                    className="h-[26px] px-2 inline-flex items-center gap-1 rounded-[7px] border text-[11.5px] font-semibold text-[var(--text-secondary)]"
                    style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                  >
                    <SFIcon icon={sfPlus} className="w-3 h-3" />
                    Add
                  </span>
                )}
              </div>
            </div>
          );
        })()}
      </td>

      {/* 8. Action: People (with count), Edit, Delete as equal medium buttons */}
      <td className="py-2 px-1 sm:px-2 text-right w-[132px] min-w-[132px]">
        <div className="flex items-center justify-end gap-1.5">
          {(() => {
            const coLower = (companyName || '').trim().toLowerCase();
            const actualPeopleCount = people.filter((p) => {
              const pName = (p.name || '').trim().toLowerCase();
              const pCo = (p.company || '').trim().toLowerCase();
              // A POC MUST have a real person name that is not empty and not equal to the company name
              return Boolean(pName && pName !== coLower && (!pCo || pName !== pCo));
            }).length;
            const box =
              'h-[30px] min-w-[30px] px-2 inline-flex items-center justify-center gap-1 rounded-[8px] border text-[12px] font-semibold tabular-nums transition-colors';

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
                    className={`w-4 h-4${isSearching ? ' animate-spin' : ''}`}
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
                <SFIcon icon={sfPerson2} className="w-4 h-4" />
                <span>{actualPeopleCount}</span>
              </button>
            );
          })()}

          {canManageLeads && onEditLead && (
            <button
              type="button"
              onClick={() => onEditLead(primaryLead)}
              className="w-[30px] h-[30px] inline-flex items-center justify-center rounded-[8px] border text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
              title={`Edit ${companyName}`}
            >
              <SFIcon icon={sfPencil} className="w-4 h-4" />
            </button>
          )}

          {canManageLeads && (
            <button
              type="button"
              onClick={() => onDeleteLead(primaryLead.id)}
              className="w-[30px] h-[30px] inline-flex items-center justify-center rounded-[8px] border text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
              title={`Delete ${companyName}`}
            >
              <SFIcon icon={sfTrash} className="w-4 h-4" />
            </button>
          )}
        </div>
      </td>
    </tr>
  );
}

export const CompanyTableRow = React.memo(CompanyTableRowComponent);
