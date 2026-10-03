'use client';

import React from 'react';
import { Guest } from '@/types/crm';
import { YtSortingTableRow } from './rows/YtSortingTableRow';
import { OutreachTableRow } from './rows/OutreachTableRow';

interface PipelineTableProps {
  isYtSorting: boolean;
  isEditorView: boolean;
  isReadOnlyEditorTable: boolean;
  canManageLeads: boolean;
  canEditGuest?: (guest: Guest) => boolean;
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
  canEditGuest,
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
                  <th className="py-2 px-1 sm:px-2 font-bold min-w-[140px] sm:w-[22%]">Company</th>
                  <th className="py-2 px-1 sm:px-2 font-bold w-[90px] min-w-[90px]">Socials</th>
                  <th className="py-2 px-1 sm:px-2 font-bold w-[125px] min-w-[125px]">Potential</th>
                  <th className="py-2 px-1 sm:px-2 font-bold w-[230px] min-w-[230px]">Notes</th>
                  <th className="py-2 px-1 sm:px-2 font-bold text-right w-[60px] min-w-[60px]">Actions</th>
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
                const leadCanManage = canEditGuest ? canEditGuest(guest) : canManageLeads;

                return isYtSorting ? (
                  <YtSortingTableRow
                    key={guest.id}
                    guest={guest}
                    isSelected={isSelected}
                    canManageLeads={leadCanManage}
                    onSelectOne={onSelectOne}
                    onUpdateField={onUpdateField}
                    onDeleteLead={onDeleteLead}
                    onEditNotes={onEditNotes}
                  />
                ) : (
                  <OutreachTableRow
                    key={guest.id}
                    guest={guest}
                    isSelected={isSelected}
                    isEditorView={isEditorView}
                    isReadOnlyEditorTable={isReadOnlyEditorTable}
                    canManageLeads={leadCanManage}
                    activeStatuses={activeStatuses}
                    onSelectOne={onSelectOne}
                    onUpdateField={onUpdateField}
                    onDeleteLead={onDeleteLead}
                    onEditEmails={onEditEmails}
                    onEditNotes={onEditNotes}
                    onEditLinks={onEditLinks}
                  />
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
