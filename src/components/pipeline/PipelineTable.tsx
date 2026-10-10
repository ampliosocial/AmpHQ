'use client';

import React from 'react';
import { Guest } from '@/types/crm';
import { YtSortingTableRow } from './rows/YtSortingTableRow';
import { CompanyTableRow, CompanyGroup } from './rows/CompanyTableRow';
import { EditorCompanyTableRow } from './rows/EditorCompanyTableRow';
import { PeopleTableRow } from './rows/PeopleTableRow';

interface PipelineTableProps {
  isYtSorting: boolean;
  isEditorView: boolean;
  isReadOnlyEditorTable: boolean;
  canManageLeads: boolean;
  canEditLead?: (lead?: Guest | null) => boolean;
  paginatedGuests: Guest[];
  selectedIds: string[];
  isAllFilteredSelected: boolean;
  isSomeFilteredSelected: boolean;
  activeStatuses: { value: string; label: string; color?: string; bg?: string }[];
  onSelectAll: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onSelectOne: (id: string, isShiftKey?: boolean) => void;
  onUpdateField: (guestId: string, field: keyof Guest, value: unknown) => void;
  onDeleteLead: (guestId: string) => void;
  onEditEmails: (guest: Guest) => void;
  onEditNotes: (guest: Guest) => void;
  onEditLinks: (guest: Guest) => void;
  totalFilteredCount: number;
  totalSetCount: number;
  // Sub-tabs: 'company' | 'people'
  subTab?: 'company' | 'people';
  onSwitchSubTab?: (subTab: 'company' | 'people') => void;
  onSelectCompanyGroup?: (companyKey: string, leadIds: string[]) => void;
  onViewCompanyPeople?: (companyName: string) => void;
}

export default function PipelineTable({
  isYtSorting,
  isEditorView,
  isReadOnlyEditorTable,
  canManageLeads,
  canEditLead,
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
  subTab = 'company',
  onSwitchSubTab,
  onSelectCompanyGroup,
  onViewCompanyPeople,
}: PipelineTableProps) {
  // Support company grouping when in outreach or editor pipeline on company tab
  const canGroupCompanies = !isYtSorting;

  // Group paginatedGuests for Company tab
  const companyGroups: CompanyGroup[] = React.useMemo(() => {
    if (!canGroupCompanies || subTab !== 'company') return [];

    const map = new Map<string, Guest[]>();
    paginatedGuests.forEach((g) => {
      const key = (g.company && g.company.trim()) ? g.company.trim().toLowerCase() : `solo_${g.id}`;
      const list = map.get(key) || [];
      list.push(g);
      map.set(key, list);
    });

    const groups: CompanyGroup[] = [];
    map.forEach((peopleList, key) => {
      const primaryLead = peopleList[0];
      const companyName = primaryLead.company?.trim() || primaryLead.name || '—';
      const industry =
        primaryLead.raw_data?.industry ||
        primaryLead.raw_data?.Industry ||
        primaryLead.raw_data?.['Industry / Niche'] ||
        primaryLead.raw_data?.Niche ||
        primaryLead.raw_data?.niche ||
        '—';
      const website = primaryLead.website || peopleList.find((p) => p.website)?.website || '';
      const youtube = primaryLead.youtube || peopleList.find((p) => p.youtube)?.youtube || '';
      const linkedin = primaryLead.linkedin || peopleList.find((p) => p.linkedin)?.linkedin || '';
      const pocName = primaryLead.name || peopleList.find((p) => p.name)?.name || '—';
      const notes = primaryLead.notes || peopleList.find((p) => p.notes)?.notes || '';

      groups.push({
        companyKey: key,
        companyName,
        industry,
        website,
        youtube,
        linkedin,
        people: peopleList,
        primaryLead,
        pocName,
        icp_tier: primaryLead.icp_tier,
        outreach_channel: primaryLead.outreach_channel,
        status: primaryLead.status,
        linkedin_status: primaryLead.linkedin_status || 'new',
        touches: primaryLead.touches || [],
        linkedin_touches: primaryLead.linkedin_touches || [],
        notes,
      });
    });

    return groups;
  }, [paginatedGuests, canGroupCompanies, subTab]);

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
          className="w-full text-left border-collapse table-auto pipeline-grid-table"
          style={{ fontSize: 'clamp(9.5px, 0.25vw + 7.5px, 12px)' }}
        >
          <thead>
            <tr
              className="border-b"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-muted)',
              }}
            >
              <th className="py-2 px-1 sm:px-2 w-8 sm:w-10 text-center align-middle">
                <div className="flex items-center justify-center">
                  <input
                    type="checkbox"
                    ref={(el) => {
                      if (el) el.indeterminate = isSomeFilteredSelected;
                    }}
                    checked={isAllFilteredSelected}
                    onChange={onSelectAll}
                    className="custom-checkbox"
                    title={isAllFilteredSelected ? 'Deselect all visible' : 'Select all visible'}
                  />
                </div>
              </th>
              <th className="py-2 px-1 sm:px-2 font-bold w-[45px] min-w-[45px] text-center" style={{ color: 'var(--color-table-title)' }}>
                #
              </th>
              {isYtSorting ? (
                <>
                  <th className="py-2 px-1 sm:px-2 font-bold min-w-[130px] sm:w-[18%]" style={{ color: 'var(--color-table-title)' }}>Company</th>
                  <th className="py-2 px-1 sm:px-2 font-bold w-[90px] min-w-[90px]" style={{ color: 'var(--color-table-title)' }}>Socials</th>
                  <th className="py-2 px-1 sm:px-2 font-bold w-[95px] min-w-[95px] text-center" style={{ color: 'var(--color-table-title)' }}>Sub Count</th>
                  <th className="py-2 px-1 sm:px-2 font-bold w-[95px] min-w-[95px] text-center" style={{ color: 'var(--color-table-title)' }}>Total Videos</th>
                  <th className="py-2 px-1 sm:px-2 font-bold w-[135px] min-w-[135px]" style={{ color: 'var(--color-table-title)' }}>Classification</th>
                  <th className="py-2 px-1 sm:px-2 font-bold w-[125px] min-w-[125px]" style={{ color: 'var(--color-table-title)' }}>Potential</th>
                  <th className="py-2 px-1 sm:px-2 font-bold w-[320px] min-w-[300px]" style={{ color: 'var(--color-table-title)' }}>Notes</th>
                  <th className="py-2 px-1 sm:px-2 font-bold text-right w-[60px] min-w-[60px]" style={{ color: 'var(--color-table-title)' }}>Actions</th>
                </>
              ) : isEditorView ? (
                subTab === 'company' ? (
                  /* Editor Company Tab: Company, Socials, Assigned, Edit Status, Notes, Links, Action */
                  <>
                    <th className="py-2 px-1 sm:px-2 font-bold min-w-[120px]" style={{ color: 'var(--color-table-title)' }}>Company</th>
                    <th className="py-2 px-1 sm:px-2 font-bold w-[90px] min-w-[90px]" style={{ color: 'var(--color-table-title)' }}>Socials</th>
                    <th className="py-2 px-1 sm:px-2 font-bold min-w-[110px]" style={{ color: 'var(--color-table-title)' }}>Assigned</th>
                    <th className="py-2 px-1 sm:px-2 font-bold min-w-[110px]" style={{ color: 'var(--color-table-title)' }}>Edit Status</th>
                    <th className="py-2 px-1 sm:px-2 font-bold min-w-[90px]" style={{ color: 'var(--color-table-title)' }}>Notes</th>
                    <th className="py-2 px-1 sm:px-2 font-bold min-w-[110px]" style={{ color: 'var(--color-table-title)' }}>Links</th>
                    <th className="py-2 px-1 sm:px-2 font-bold text-right w-[60px] min-w-[60px]" style={{ color: 'var(--color-table-title)' }}>Action</th>
                  </>
                ) : (
                  /* Editor People Tab: Company, Name, Designation, Social, Email */
                  <>
                    <th className="py-2 px-1 sm:px-2 font-bold min-w-[120px]" style={{ color: 'var(--color-table-title)' }}>Company</th>
                    <th className="py-2 px-1 sm:px-2 font-bold min-w-[110px]" style={{ color: 'var(--color-table-title)' }}>Name</th>
                    <th className="py-2 px-1 sm:px-2 font-bold min-w-[100px]" style={{ color: 'var(--color-table-title)' }}>Designation</th>
                    <th className="py-2 px-1 sm:px-2 font-bold w-[90px] min-w-[90px]" style={{ color: 'var(--color-table-title)' }}>Social</th>
                    <th className="py-2 px-1 sm:px-2 font-bold min-w-[150px]" style={{ color: 'var(--color-table-title)' }}>Email</th>
                  </>
                )
              ) : subTab === 'company' ? (
                /* Outreach Company Tab Columns: Company, Industry, Socials, ICP, Strategy, Campaign Stats, Notes, Action */
                <>
                  <th className="py-2 px-1 sm:px-2 font-bold min-w-[120px]" style={{ color: 'var(--color-table-title)' }}>Company</th>
                  <th className="py-2 px-1 sm:px-2 font-bold min-w-[90px]" style={{ color: 'var(--color-table-title)' }}>Industry</th>
                  <th className="py-2 px-1 sm:px-2 font-bold w-[90px] min-w-[90px]" style={{ color: 'var(--color-table-title)' }}>Socials</th>
                  <th className="py-2 px-1 sm:px-2 font-bold min-w-[110px]" style={{ color: 'var(--color-table-title)' }}>ICP</th>
                  <th className="py-2 px-1 sm:px-2 font-bold min-w-[110px]" style={{ color: 'var(--color-table-title)' }}>Strategy</th>
                  <th className="py-2 px-1 sm:px-2 font-bold min-w-[160px]" style={{ color: 'var(--color-table-title)' }}>Campaign Stats</th>
                  <th className="py-2 px-1 sm:px-2 font-bold min-w-[220px]" style={{ color: 'var(--color-table-title)' }}>Notes</th>
                  <th className="py-2 px-1 sm:px-2 font-bold text-right w-[60px] min-w-[60px]" style={{ color: 'var(--color-table-title)' }}>Action</th>
                </>
              ) : (
                /* Outreach People Tab Columns: Company, Name, Designation, Social, Email */
                <>
                  <th className="py-2 px-1 sm:px-2 font-bold min-w-[120px]" style={{ color: 'var(--color-table-title)' }}>Company</th>
                  <th className="py-2 px-1 sm:px-2 font-bold min-w-[110px]" style={{ color: 'var(--color-table-title)' }}>Name</th>
                  <th className="py-2 px-1 sm:px-2 font-bold min-w-[100px]" style={{ color: 'var(--color-table-title)' }}>Designation</th>
                  <th className="py-2 px-1 sm:px-2 font-bold w-[90px] min-w-[90px]" style={{ color: 'var(--color-table-title)' }}>Social</th>
                  <th className="py-2 px-1 sm:px-2 font-bold min-w-[150px]" style={{ color: 'var(--color-table-title)' }}>Email</th>
                </>
              )}
            </tr>
          </thead>
          <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
            {paginatedGuests.length === 0 ? (
              <tr>
                <td
                  colSpan={isYtSorting ? 9 : isEditorView ? (subTab === 'company' ? 9 : 7) : subTab === 'company' ? 11 : 7}
                  className="p-8 text-center"
                  style={{ color: 'var(--text-muted)' }}
                >
                  No leads found matching current filters. Click &quot;Add Lead&quot; to create your first prospect.
                </td>
              </tr>
            ) : isYtSorting ? (
              paginatedGuests.map((guest, index) => {
                const isSelected = selectedIds.includes(guest.id);
                const rowCanManage = canManageLeads && (canEditLead ? canEditLead(guest) : true);
                return (
                  <YtSortingTableRow
                    key={guest.id}
                    guest={guest}
                    rowIndex={index + 1}
                    isSelected={isSelected}
                    canManageLeads={rowCanManage}
                    onSelectOne={onSelectOne}
                    onUpdateField={onUpdateField}
                    onDeleteLead={onDeleteLead}
                    onEditNotes={onEditNotes}
                  />
                );
              })
            ) : isEditorView ? (
              subTab === 'company' ? (
                companyGroups.map((group, index) => {
                  const isSelected = group.people.every((p) => selectedIds.includes(p.id));
                  const rowCanManage = canManageLeads && (canEditLead ? canEditLead(group.primaryLead) : true);
                  const rowReadOnly = isReadOnlyEditorTable || (canEditLead ? !canEditLead(group.primaryLead) : false);
                  return (
                    <EditorCompanyTableRow
                      key={group.companyKey}
                      companyGroup={group}
                      rowIndex={index + 1}
                      isSelected={isSelected}
                      isReadOnlyEditorTable={rowReadOnly}
                      canManageLeads={rowCanManage}
                      activeStatuses={activeStatuses}
                      onSelectCompany={() => {
                        const groupIds = group.people.map((p) => p.id);
                        if (onSelectCompanyGroup) {
                          onSelectCompanyGroup(group.companyKey, groupIds);
                        } else {
                          onSelectOne(group.primaryLead.id);
                        }
                      }}
                      onUpdateField={onUpdateField}
                      onEditNotes={onEditNotes}
                      onEditLinks={onEditLinks}
                      onViewCompanyPeople={(companyName) => {
                        if (onViewCompanyPeople) {
                          onViewCompanyPeople(companyName);
                        } else if (onSwitchSubTab) {
                          onSwitchSubTab('people');
                        }
                      }}
                    />
                  );
                })
              ) : (
                paginatedGuests.map((guest, index) => {
                  const isSelected = selectedIds.includes(guest.id);
                  const rowCanManage = canManageLeads && (canEditLead ? canEditLead(guest) : true);
                  return (
                    <PeopleTableRow
                      key={guest.id}
                      guest={guest}
                      rowIndex={index + 1}
                      isSelected={isSelected}
                      canManageLeads={rowCanManage}
                      onSelectOne={onSelectOne}
                      onUpdateField={onUpdateField}
                      onEditEmails={onEditEmails}
                    />
                  );
                })
              )
            ) : subTab === 'company' ? (
              companyGroups.map((group, index) => {
                const isSelected = group.people.every((p) => selectedIds.includes(p.id));
                const rowCanManage = canManageLeads && (canEditLead ? canEditLead(group.primaryLead) : true);
                return (
                  <CompanyTableRow
                    key={group.companyKey}
                    companyGroup={group}
                    rowIndex={index + 1}
                    isSelected={isSelected}
                    canManageLeads={rowCanManage}
                    activeStatuses={activeStatuses}
                    onSelectCompany={() => {
                      const groupIds = group.people.map((p) => p.id);
                      if (onSelectCompanyGroup) {
                        onSelectCompanyGroup(group.companyKey, groupIds);
                      } else {
                        onSelectOne(group.primaryLead.id);
                      }
                    }}
                    onUpdateField={onUpdateField}
                    onDeleteLead={onDeleteLead}
                    onEditNotes={onEditNotes}
                    onViewCompanyPeople={(companyName) => {
                      if (onViewCompanyPeople) {
                        onViewCompanyPeople(companyName);
                      } else if (onSwitchSubTab) {
                        onSwitchSubTab('people');
                      }
                    }}
                  />
                );
              })
            ) : (
              paginatedGuests.map((guest, index) => {
                const isSelected = selectedIds.includes(guest.id);
                const rowCanManage = canManageLeads && (canEditLead ? canEditLead(guest) : true);
                return (
                  <PeopleTableRow
                    key={guest.id}
                    guest={guest}
                    rowIndex={index + 1}
                    isSelected={isSelected}
                    canManageLeads={rowCanManage}
                    onSelectOne={onSelectOne}
                    onUpdateField={onUpdateField}
                    onEditEmails={onEditEmails}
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
          {`${totalFilteredCount}/${totalSetCount}`}
        </span>
        {selectedIds.length > 0 && (
          <span style={{ color: 'var(--color-primary)', fontWeight: 'bold' }}>
            {selectedIds.length}
          </span>
        )}
      </div>
    </div>
  );
}
