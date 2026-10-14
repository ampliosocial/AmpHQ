'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Guest } from '@/types/crm';
import { CLIENT_STATUSES, sanitizeUrlValue, BRAND_COLORS } from '@/lib/constants';
import CustomDropdown from '../CustomDropdown';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faGlobe,
  faTrashCan,
  faCopy,
  faCheck,
  faPenToSquare,
  faGear,
  faArrowUpRightFromSquare,
} from '@fortawesome/free-solid-svg-icons';
import { faYoutube, faLinkedin } from '@fortawesome/free-brands-svg-icons';

interface ClientLeadsTableRowProps {
  guest: Guest;
  rowIndex?: number;
  isSelected: boolean;
  canManageLeads: boolean;
  onSelectOne: (id: string, isShiftKey?: boolean) => void;
  onUpdateField: (guestId: string, field: keyof Guest, value: unknown) => void;
  onDeleteLead: (guestId: string) => void;
  onEditLead?: (guest: Guest) => void;
  onManageCredentials?: (guest: Guest) => void;
  onViewCompanyPeople?: (companyName: string) => void;
  showSocials?: boolean;
  columnOrder?: 'default' | 'email_first';
}

export function ClientLeadsTableRow({
  guest,
  rowIndex,
  isSelected,
  canManageLeads,
  onSelectOne,
  onUpdateField,
  onDeleteLead,
  onEditLead,
  onManageCredentials,
  showSocials = true,
  columnOrder = 'default',
}: ClientLeadsTableRowProps) {
  const [copiedEmail, setCopiedEmail] = useState(false);

  const getSafeUrl = (raw?: string | null) => {
    const clean = sanitizeUrlValue(raw);
    if (!clean) return '';
    return clean.startsWith('http://') || clean.startsWith('https://') ? clean : `https://${clean}`;
  };

  const ytUrl = getSafeUrl(guest.youtube);
  const liUrl = getSafeUrl(guest.linkedin);
  const webUrl = getSafeUrl(guest.website);

  const statusOptions = CLIENT_STATUSES.map((st) => ({
    value: st.value,
    label: st.label,
    color: st.color,
    bg: st.bg,
  }));

  const handleCopyEmail = (e: React.MouseEvent, emailText: string) => {
    e.stopPropagation();
    if (!emailText) return;
    navigator.clipboard.writeText(emailText);
    setCopiedEmail(true);
    setTimeout(() => setCopiedEmail(false), 1600);
  };

  const formattedCreatedDate = React.useMemo(() => {
    if (!guest.created_at) return '—';
    try {
      const d = new Date(guest.created_at);
      if (isNaN(d.getTime())) return '—';
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return `${months[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
    } catch {
      return '—';
    }
  }, [guest.created_at]);

  const currentServices = guest.client_services || {
    podcast: 0,
    long_form: 0,
    short_form: 0,
    thumbnails: 0,
  };


  return (
    <tr
      className="transition-colors hover:bg-[var(--bg-surface-hover)]"
      style={{
        backgroundColor: isSelected ? 'var(--color-row-selected)' : 'transparent',
      }}
    >
      {/* 1. Selection Checkbox */}
      <td className="py-1.5 px-1 sm:px-2 w-8 sm:w-10 text-center align-middle">
        <div className="flex items-center justify-center">
          <input
            type="checkbox"
            checked={isSelected}
            onClick={(e) => {
              e.stopPropagation();
              onSelectOne(guest.id, (e.nativeEvent as MouseEvent).shiftKey);
            }}
            onChange={() => {}}
            className="custom-checkbox"
          />
        </div>
      </td>

      {/* 2. Serial Number (#) */}
      <td className="py-2 px-1 sm:px-2 text-center align-middle whitespace-nowrap">
        <span className="font-medium-11" style={{ color: 'var(--text-muted)' }}>
          {rowIndex ?? '—'}
        </span>
      </td>

      {/* 3. Company */}
      <td className="py-2 px-1 sm:px-2">
        <div
          className="font-bold-12 leading-tight truncate"
          style={{
            color: 'var(--text-primary)',
            maxWidth: 'clamp(100px, 12vw, 170px)',
          }}
          title={guest.company || '—'}
        >
          {guest.company || '—'}
        </div>
      </td>

      {/* 4. Client (Name) */}
      <td className="py-2 px-1 sm:px-2">
        <div
          className="font-medium-12 leading-tight truncate"
          style={{
            color: 'var(--text-primary)',
            maxWidth: 'clamp(100px, 12vw, 150px)',
          }}
          title={guest.name}
        >
          {guest.name || '—'}
        </div>
      </td>

      {/* Socials Column (Optional) */}
      {showSocials && (
        <td className="py-2 px-1 sm:px-2 w-[85px] min-w-[85px]">
          <div className="flex items-center gap-1.5">
            {ytUrl ? (
              <a
                href={ytUrl}
                target="_blank"
                rel="noreferrer"
                className="w-5 h-5 rounded flex items-center justify-center hover:opacity-80 transition-opacity"
                style={{ color: BRAND_COLORS.youtube }}
                title={ytUrl}
              >
                <FontAwesomeIcon icon={faYoutube} className="w-3.5 h-3.5" />
              </a>
            ) : (
              <div className="w-5 h-5 flex items-center justify-center opacity-25 text-[var(--text-muted)]">
                <FontAwesomeIcon icon={faYoutube} className="w-3.5 h-3.5" />
              </div>
            )}

            {liUrl ? (
              <a
                href={liUrl}
                target="_blank"
                rel="noreferrer"
                className="w-5 h-5 rounded flex items-center justify-center hover:opacity-80 transition-opacity"
                style={{ color: BRAND_COLORS.linkedin }}
                title={liUrl}
              >
                <FontAwesomeIcon icon={faLinkedin} className="w-3.5 h-3.5" />
              </a>
            ) : (
              <div className="w-5 h-5 flex items-center justify-center opacity-25 text-[var(--text-muted)]">
                <FontAwesomeIcon icon={faLinkedin} className="w-3.5 h-3.5" />
              </div>
            )}

            {webUrl ? (
              <a
                href={webUrl}
                target="_blank"
                rel="noreferrer"
                className="w-5 h-5 rounded flex items-center justify-center hover:opacity-80 transition-opacity text-[var(--text-secondary)]"
                title={webUrl}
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
      )}

      {/* Email First Order: Email then POC */}
      {columnOrder === 'email_first' ? (
        <>
          {/* Email */}
          <td className="py-2 px-1 sm:px-2 min-w-[140px]">
            {guest.email ? (
              <div className="flex items-center gap-1.5 group max-w-[170px]">
                <span className="font-mono text-xs truncate" style={{ color: 'var(--text-secondary)' }} title={guest.email}>
                  {guest.email}
                </span>
                <button
                  type="button"
                  onClick={(e) => handleCopyEmail(e, guest.email)}
                  className="p-1 rounded hover:bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors opacity-0 group-hover:opacity-100 cursor-pointer flex-none"
                  title="Copy email"
                >
                  <FontAwesomeIcon icon={copiedEmail ? faCheck : faCopy} className={`w-2.5 h-2.5 ${copiedEmail ? 'text-emerald-500' : ''}`} />
                </button>
              </div>
            ) : (
              <span className="font-regular-11 italic" style={{ color: 'var(--text-muted)' }}>No email</span>
            )}
          </td>

          {/* POC */}
          <td className="py-2 px-1 sm:px-2 min-w-[120px]">
            {(() => {
              const isPerson = Boolean(
                guest.name &&
                guest.name.trim() &&
                (!guest.company || guest.name.trim().toLowerCase() !== guest.company.trim().toLowerCase())
              );
              const displayName = isPerson ? guest.name.trim() : '—';
              return (
                <div
                  className="font-medium-12 leading-tight truncate"
                  style={{
                    color: 'var(--text-secondary)',
                    maxWidth: 'clamp(90px, 10vw, 140px)',
                  }}
                  title={displayName}
                >
                  {displayName}
                </div>
              );
            })()}
          </td>
        </>
      ) : (
        <>
          {/* POC */}
          <td className="py-2 px-1 sm:px-2 min-w-[120px]">
            {(() => {
              const isPerson = Boolean(
                guest.name &&
                guest.name.trim() &&
                (!guest.company || guest.name.trim().toLowerCase() !== guest.company.trim().toLowerCase())
              );
              const displayName = isPerson ? guest.name.trim() : '—';
              return (
                <div
                  className="font-medium-12 leading-tight truncate"
                  style={{
                    color: 'var(--text-secondary)',
                    maxWidth: 'clamp(90px, 10vw, 140px)',
                  }}
                  title={displayName}
                >
                  {displayName}
                </div>
              );
            })()}
          </td>

          {/* Email */}
          <td className="py-2 px-1 sm:px-2 min-w-[140px]">
            {guest.email ? (
              <div className="flex items-center gap-1.5 group max-w-[170px]">
                <span className="font-mono text-xs truncate" style={{ color: 'var(--text-secondary)' }} title={guest.email}>
                  {guest.email}
                </span>
                <button
                  type="button"
                  onClick={(e) => handleCopyEmail(e, guest.email)}
                  className="p-1 rounded hover:bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors opacity-0 group-hover:opacity-100 cursor-pointer flex-none"
                  title="Copy email"
                >
                  <FontAwesomeIcon icon={copiedEmail ? faCheck : faCopy} className={`w-2.5 h-2.5 ${copiedEmail ? 'text-emerald-500' : ''}`} />
                </button>
              </div>
            ) : (
              <span className="font-regular-11 italic" style={{ color: 'var(--text-muted)' }}>No email</span>
            )}
          </td>
        </>
      )}

      {/* 8. Services (Deliverable counts) */}
      <td className="py-2 px-1 sm:px-2 min-w-[195px]">
        <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded-[var(--radius-sm)] bg-[var(--bg-subtle)] border border-[var(--border-subtle)] font-medium-11" style={{ color: 'var(--text-secondary)' }}>
          <span title="Podcasts" className="flex items-center gap-0.5">
            <span className="font-medium-11" style={{ color: 'var(--text-muted)' }}>Pod:</span>
            <span className="font-bold-11" style={{ color: 'var(--text-primary)' }}>{currentServices.podcast || 0}</span>
          </span>
          <span style={{ color: 'var(--border-subtle)' }}>|</span>
          <span title="Long Form Videos" className="flex items-center gap-0.5">
            <span className="font-medium-11" style={{ color: 'var(--text-muted)' }}>LF:</span>
            <span className="font-bold-11" style={{ color: 'var(--text-primary)' }}>{currentServices.long_form || 0}</span>
          </span>
          <span style={{ color: 'var(--border-subtle)' }}>|</span>
          <span title="Short Form Videos" className="flex items-center gap-0.5">
            <span className="font-medium-11" style={{ color: 'var(--text-muted)' }}>SF:</span>
            <span className="font-bold-11" style={{ color: 'var(--text-primary)' }}>{currentServices.short_form || 0}</span>
          </span>
          <span style={{ color: 'var(--border-subtle)' }}>|</span>
          <span title="Thumbnails" className="flex items-center gap-0.5">
            <span className="font-medium-11" style={{ color: 'var(--text-muted)' }}>Th:</span>
            <span className="font-bold-11" style={{ color: 'var(--text-primary)' }}>{currentServices.thumbnails || 0}</span>
          </span>
        </div>
      </td>

      {/* 9. Package Amount */}
      <td className="py-2 px-1 sm:px-2 min-w-[120px]">
        {canManageLeads ? (
          <input
            type="text"
            defaultValue={guest.package_amount || ''}
            key={guest.package_amount || ''}
            onBlur={(e) => {
              if (e.target.value !== (guest.package_amount || '')) {
                onUpdateField(guest.id, 'package_amount', e.target.value);
              }
            }}
            placeholder="$0 / mo"
            className="w-full px-2 py-1 font-medium-12 rounded border bg-transparent text-[var(--text-primary)] border-[var(--border-subtle)] focus:outline-none focus:border-[var(--color-primary)] placeholder:text-[var(--text-muted)] placeholder:font-normal"
          />
        ) : (
          <span className="font-medium-12" style={{ color: 'var(--text-primary)' }}>
            {guest.package_amount || '—'}
          </span>
        )}
      </td>

      {/* 10. Status Dropdown */}
      <td className="py-2 px-1 sm:px-2 min-w-[130px]">
        <CustomDropdown
          value={guest.client_status || 'active'}
          options={statusOptions}
          isStatus={true}
          disabled={!canManageLeads}
          onChange={(val: string) => onUpdateField(guest.id, 'client_status', val)}
        />
      </td>

      {/* 11. Created at */}
      <td className="py-2 px-1 sm:px-2 min-w-[100px] font-regular-12 whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>
        {formattedCreatedDate}
      </td>

      {/* 12. Actions */}
      <td className={`py-2 px-1 sm:px-2 text-right ${onManageCredentials ? 'w-[140px] min-w-[140px]' : 'w-[80px] min-w-[80px]'}`}>
        {canManageLeads && (
          <div className="flex items-center justify-end gap-1">
            {onManageCredentials && (
              <Link
                href={`/clients/${guest.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="p-1.5 rounded hover:bg-[var(--color-primary)]/10 text-[var(--text-secondary)] hover:text-[var(--color-primary)] transition-colors cursor-pointer"
                title="Open Client Management Portal"
              >
                <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="w-3.5 h-3.5" />
              </Link>
            )}
            {onManageCredentials && (
              <button
                type="button"
                onClick={() => onManageCredentials(guest)}
                className="p-1.5 rounded hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] hover:text-[var(--color-primary)] transition-colors cursor-pointer"
                title="Client Portal Credentials"
              >
                <FontAwesomeIcon icon={faGear} className="w-3.5 h-3.5" />
              </button>
            )}
            {onEditLead && (
              <button
                type="button"
                onClick={() => onEditLead(guest)}
                className="p-1.5 rounded hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] hover:text-[var(--color-primary)] transition-colors cursor-pointer"
                title="Edit client lead"
              >
                <FontAwesomeIcon icon={faPenToSquare} className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onDeleteLead(guest.id)}
              className="p-1.5 rounded hover:bg-rose-500/10 text-rose-500 transition-colors cursor-pointer"
              title="Delete client lead"
            >
              <FontAwesomeIcon icon={faTrashCan} className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </td>
    </tr>
  );
}
