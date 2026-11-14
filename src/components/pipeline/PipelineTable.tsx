'use client';

import React from 'react';
import { Guest } from '@/types/crm';
import { YtSortingTableRow } from './rows/YtSortingTableRow';
import { CompanyTableRow, CompanyGroup } from './rows/CompanyTableRow';
import { EditorCompanyTableRow } from './rows/EditorCompanyTableRow';
import { formatCompanyRevenue } from '@/lib/revenue';
import { formatCompanySize } from '@/lib/companySize';
import { PeopleTableRow } from './rows/PeopleTableRow';
import { ActiveClientsTableRow } from './rows/ActiveClientsTableRow';
import SelectMenu from './SelectMenu';
import PrimePocHeader, { type FounderBulk } from './PrimePocHeader';
import { sanitizeNotesDisplay } from '@/lib/metadataSerializer';
import {
  SFIcon,
  sfArrowUpAndDown,
  sfChevronUp,
  sfChevronDown,
} from '@/components/icons';

interface PipelineTableProps {
  isYtSorting: boolean;
  isEditorView: boolean;
  isActiveClients?: boolean;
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
  onEditLead?: (guest: Guest) => void;
  onEditEmails: (guest: Guest) => void;
  onEditNotes: (guest: Guest) => void;
  onEditLinks: (guest: Guest) => void;
  totalFilteredCount: number;
  totalSetCount: number;
  allGuests?: Guest[];
  // Pagination
  currentPage?: number;
  pageSize?: number;
  // Sub-tabs: 'company' | 'people'
  subTab?: 'company' | 'people';
  onSwitchSubTab?: (subTab: 'company' | 'people') => void;
  onSelectCompanyGroup?: (companyKey: string, leadIds: string[], primaryLeadId?: string) => void;
  onViewCompanyPeople?: (companyName: string) => void;
  /** Prime POC column: header buttons for Find emails, and the founders ticked in the rows. */
  founderBulk?: FounderBulk;
  founderSel?: ReadonlySet<string>;
  onToggleFounder?: (key: string) => void;
  // Sub Count sorting
  subCountSort?: 'original' | 'asc' | 'desc';
  onToggleSubCountSort?: () => void;
  /** Header checkbox opens a menu: this page / whole set / rows X to Y. Falls back to the plain checkbox. */
  selectMenu?: { pageIds: string[]; allIds: string[]; onChange: (ids: string[]) => void; noun?: string };
}

export default function PipelineTable({
  isYtSorting,
  isEditorView,
  isActiveClients = false,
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
  onEditLead,
  onEditEmails,
  onEditNotes,
  onEditLinks,
  totalFilteredCount,
  totalSetCount,
  allGuests,
  currentPage = 1,
  pageSize = 20,
  subTab = 'company',
  onSwitchSubTab,
  onSelectCompanyGroup,
  onViewCompanyPeople,
  founderBulk,
  founderSel,
  onToggleFounder,
  subCountSort = 'original',
  onToggleSubCountSort,
  selectMenu,
}: PipelineTableProps) {
  // Base offset for row numbers based on current page
  const pageOffset = (currentPage - 1) * pageSize;

  // Support company grouping when in outreach or editor pipeline on company tab
  const canGroupCompanies = !isYtSorting;

  // Group paginatedGuests for Company tab
  const companyGroups: CompanyGroup[] = React.useMemo(() => {
    if (!canGroupCompanies || subTab !== 'company') return [];

    const pool = allGuests || paginatedGuests;
    const allPeopleByCompany = new Map<string, Guest[]>();
    pool.forEach((g) => {
      const coKey = (g.company && g.company.trim()) ? g.company.trim().toLowerCase() : '';
      if (coKey) {
        const list = allPeopleByCompany.get(coKey) || [];
        list.push(g);
        allPeopleByCompany.set(coKey, list);
      }
    });

    const map = new Map<string, Guest[]>();
    paginatedGuests.forEach((g) => {
      const key = (g.company && g.company.trim()) ? g.company.trim().toLowerCase() : `solo_${g.id}`;
      const list = map.get(key) || [];
      list.push(g);
      map.set(key, list);
    });

    const groups: CompanyGroup[] = [];
    map.forEach((companyRecords, key) => {
      // Associated people include records in this group plus any people in pool with same company
      const poolPeople = allPeopleByCompany.get(key) || [];
      const peopleListMap = new Map<string, Guest>();
      companyRecords.forEach((r) => peopleListMap.set(r.id, r));
      poolPeople.forEach((r) => peopleListMap.set(r.id, r));
      const peopleList = Array.from(peopleListMap.values());

      // Find the primary company record (has company info, raw_data, website, or empty name)
      const companyLead =
        companyRecords.find(
          (p) =>
            (p.raw_data && ('company_name' in p.raw_data || 'company_industry' in p.raw_data)) ||
            (p.company && (!p.name || p.name.trim().toLowerCase() === p.company.trim().toLowerCase()))
        ) ||
        companyRecords.find((p) => p.youtube || p.website || p.raw_data?.company_industry || p.raw_data?.industry) ||
        companyRecords[0];

      const primaryLead = companyLead || companyRecords[0];
      const companyName = primaryLead.company?.trim() || companyRecords.find((p) => p.company?.trim())?.company?.trim() || '—';

      // Find industry from raw_data of company lead or any record in the group
      let industry = '—';
      for (const p of peopleList) {
        const ind =
          p.raw_data?.company_industry ||
          p.raw_data?.industry ||
          p.raw_data?.Industry ||
          p.raw_data?.['Industry / Niche'] ||
          p.raw_data?.Niche ||
          p.raw_data?.niche;
        if (ind && ind.trim() && ind !== '—') {
          industry = ind.trim();
          break;
        }
      }

      // Revenue from the imported CSV data (company record first, then anyone in the group)
      const revenue =
        formatCompanyRevenue(primaryLead.raw_data) ||
        peopleList.map((p) => formatCompanyRevenue(p.raw_data)).find(Boolean) ||
        '';

      // Employee size from the imported CSV data (Oppora: company_size, e.g. 11-50)
      const employees =
        formatCompanySize(primaryLead.raw_data) ||
        peopleList.map((p) => formatCompanySize(p.raw_data)).find(Boolean) ||
        '';

      // Collect website: prefer company record, then any person record
      const website =
        primaryLead.website ||
        peopleList.find((p) => p.website)?.website ||
        primaryLead.raw_data?.company_website ||
        peopleList.find((p) => p.raw_data?.company_website)?.raw_data?.company_website ||
        '';

      // Collect YouTube: prefer company record, then any person record
      const youtube =
        primaryLead.youtube ||
        peopleList.find((p) => p.youtube)?.youtube ||
        primaryLead.raw_data?.['YT Link'] ||
        primaryLead.raw_data?.['yt link'] ||
        peopleList.find((p) => p.raw_data?.['YT Link'])?.raw_data?.['YT Link'] ||
        '';

      // Collect LinkedIn: company LinkedIn if available in raw_data, otherwise company lead's LinkedIn, then any
      const linkedin =
        primaryLead.raw_data?.company_linkedin ||
        peopleList.find((p) => p.raw_data?.company_linkedin)?.raw_data?.company_linkedin ||
        primaryLead.linkedin ||
        peopleList.find((p) => p.linkedin)?.linkedin ||
        '';

      // POC name: find an actual individual person associated with this company (where person name != company name)
      const personLead = peopleList.find(
        (p) =>
          Boolean(p.name?.trim()) &&
          Boolean(companyName?.trim()) &&
          p.name.trim().toLowerCase() !== companyName.trim().toLowerCase() &&
          Boolean(p.role?.trim())
      ) || peopleList.find(
        (p) =>
          Boolean(p.name?.trim()) &&
          Boolean(companyName?.trim()) &&
          p.name.trim().toLowerCase() !== companyName.trim().toLowerCase()
      );

      const pocName = personLead?.name?.trim() || '';

      // Notes: prefer company notes, or notes from any person (sanitized of metadata)
      const rawNotes = primaryLead.notes || peopleList.find((p) => p.notes)?.notes || '';
      const notes = sanitizeNotesDisplay(rawNotes);

      groups.push({
        companyKey: key,
        companyName,
        industry,
        revenue,
        employees,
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
  }, [paginatedGuests, canGroupCompanies, subTab, allGuests]);

  // Lookup map for CompanyGroup by company name / key (for People tab to retrieve company socials)
  const companyGroupMap: Map<string, CompanyGroup> = React.useMemo(() => {
    if (!canGroupCompanies) return new Map();

    const pool = allGuests || paginatedGuests;
    const allPeopleByCompany = new Map<string, Guest[]>();
    pool.forEach((g) => {
      const coKey = (g.company && g.company.trim()) ? g.company.trim().toLowerCase() : '';
      if (coKey) {
        const list = allPeopleByCompany.get(coKey) || [];
        list.push(g);
        allPeopleByCompany.set(coKey, list);
      }
    });

    const groupsMap = new Map<string, CompanyGroup>();
    allPeopleByCompany.forEach((peopleList, key) => {
      const companyLead =
        peopleList.find(
          (p) =>
            (p.raw_data && ('company_name' in p.raw_data || 'company_industry' in p.raw_data)) ||
            (p.company && (!p.name || p.name.trim().toLowerCase() === p.company.trim().toLowerCase()))
        ) ||
        peopleList.find((p) => p.youtube || p.website || p.raw_data?.company_industry || p.raw_data?.industry) ||
        peopleList[0];

      const primaryLead = companyLead || peopleList[0];
      const companyName = primaryLead.company?.trim() || peopleList.find((p) => p.company?.trim())?.company?.trim() || '—';

      let industry = '—';
      for (const p of peopleList) {
        const ind =
          p.raw_data?.company_industry ||
          p.raw_data?.industry ||
          p.raw_data?.Industry ||
          p.raw_data?.['Industry / Niche'] ||
          p.raw_data?.Niche ||
          p.raw_data?.niche;
        if (ind && ind.trim() && ind !== '—') {
          industry = ind.trim();
          break;
        }
      }

      const website =
        primaryLead.website ||
        peopleList.find((p) => p.website)?.website ||
        primaryLead.raw_data?.company_website ||
        peopleList.find((p) => p.raw_data?.company_website)?.raw_data?.company_website ||
        '';

      const youtube =
        primaryLead.youtube ||
        peopleList.find((p) => p.youtube)?.youtube ||
        primaryLead.raw_data?.['YT Link'] ||
        primaryLead.raw_data?.['yt link'] ||
        peopleList.find((p) => p.raw_data?.['YT Link'])?.raw_data?.['YT Link'] ||
        '';

      const linkedin =
        primaryLead.raw_data?.company_linkedin ||
        peopleList.find((p) => p.raw_data?.company_linkedin)?.raw_data?.company_linkedin ||
        primaryLead.linkedin ||
        peopleList.find((p) => p.linkedin)?.linkedin ||
        '';

      const personLead = peopleList.find(
        (p) =>
          Boolean(p.name?.trim()) &&
          Boolean(companyName?.trim()) &&
          p.name.trim().toLowerCase() !== companyName.trim().toLowerCase() &&
          Boolean(p.role?.trim())
      ) || peopleList.find(
        (p) =>
          Boolean(p.name?.trim()) &&
          Boolean(companyName?.trim()) &&
          p.name.trim().toLowerCase() !== companyName.trim().toLowerCase()
      );

      const pocName = personLead?.name?.trim() || '';
      const rawNotes = primaryLead.notes || peopleList.find((p) => p.notes)?.notes || '';
      const notes = sanitizeNotesDisplay(rawNotes);

      groupsMap.set(key, {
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

    return groupsMap;
  }, [canGroupCompanies, allGuests, paginatedGuests]);

  const topScrollRef = React.useRef<HTMLDivElement>(null);
  const bottomScrollRef = React.useRef<HTMLDivElement>(null);
  const [scrollWidth, setScrollWidth] = React.useState<number>(0);
  const [hasOverflow, setHasOverflow] = React.useState<boolean>(false);

  // Synchronize scroll positions between top dragger bar and table container
  React.useEffect(() => {
    const bottomEl = bottomScrollRef.current;
    const topEl = topScrollRef.current;
    if (!bottomEl || !topEl) return;

    const updateDimensions = () => {
      setScrollWidth(bottomEl.scrollWidth);
      setHasOverflow(bottomEl.scrollWidth > bottomEl.clientWidth);
    };

    updateDimensions();

    const resizeObserver = new ResizeObserver(() => {
      updateDimensions();
    });
    resizeObserver.observe(bottomEl);

    let isSyncingTop = false;
    let isSyncingBottom = false;

    const handleTopScroll = () => {
      if (isSyncingBottom) return;
      isSyncingTop = true;
      bottomEl.scrollLeft = topEl.scrollLeft;
      requestAnimationFrame(() => {
        isSyncingTop = false;
      });
    };

    const handleBottomScroll = () => {
      if (isSyncingTop) return;
      isSyncingBottom = true;
      topEl.scrollLeft = bottomEl.scrollLeft;
      requestAnimationFrame(() => {
        isSyncingBottom = false;
      });
    };

    topEl.addEventListener('scroll', handleTopScroll, { passive: true });
    bottomEl.addEventListener('scroll', handleBottomScroll, { passive: true });

    window.addEventListener('resize', updateDimensions);

    return () => {
      resizeObserver.disconnect();
      topEl.removeEventListener('scroll', handleTopScroll);
      bottomEl.removeEventListener('scroll', handleBottomScroll);
      window.removeEventListener('resize', updateDimensions);
    };
  }, [paginatedGuests.length, isYtSorting, subTab]);

  // Drag to scroll horizontally by grabbing empty area in the table container
  const [isDragging, setIsDragging] = React.useState<boolean>(false);
  const dragStartRef = React.useRef<{
    startX: number;
    scrollLeft: number;
    hasDragged: boolean;
  }>({ startX: 0, scrollLeft: 0, hasDragged: false });

  const handleMouseDown = React.useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    // Only drag on primary left click
    if (e.button !== 0) return;

    // Only allow drag if table has horizontal overflow
    if (!hasOverflow) return;

    const target = e.target as HTMLElement | null;
    if (!target) return;

    // Do NOT drag if user clicked on:
    // 1. Any interactive form/control elements or links
    if (
      target.closest('button') ||
      target.closest('input') ||
      target.closest('select') ||
      target.closest('textarea') ||
      target.closest('a') ||
      target.closest('[role="button"]') ||
      target.closest('.interactive') ||
      target.closest('[data-no-drag]')
    ) {
      return;
    }

    // 2. Any element containing selectable text (paragraphs, titles, labels, spans with content, or custom text cells)
    const selection = window.getSelection();
    if (selection && selection.toString().length > 0) {
      return;
    }

    // Only allow drag if the click landed on table structural backgrounds, padding, empty cell space (td/tr/tbody/table/container)
    const isStructuralEmptyArea =
      target.tagName === 'TD' ||
      target.tagName === 'TR' ||
      target.tagName === 'TBODY' ||
      target.tagName === 'TABLE' ||
      target === bottomScrollRef.current ||
      target.classList.contains('pipeline-grid-table');

    if (!isStructuralEmptyArea) {
      // If clicked inside a div/span inside a cell, check if it's explicitly marked as empty background space
      // or if it has non-empty text content (user is selecting text or clicking a badge/card)
      const text = target.innerText?.trim();
      if (text && text.length > 0) {
        return; // Normal text - allow selection, do not drag
      }
    }

    const container = bottomScrollRef.current;
    if (!container) return;

    dragStartRef.current = {
      startX: e.pageX,
      scrollLeft: container.scrollLeft,
      hasDragged: false,
    };
    setIsDragging(true);
  }, [hasOverflow]);

  React.useEffect(() => {
    if (!isDragging) return;

    const handleMouseMove = (e: MouseEvent) => {
      const container = bottomScrollRef.current;
      if (!container) return;

      const deltaX = e.pageX - dragStartRef.current.startX;
      if (Math.abs(deltaX) > 3) {
        dragStartRef.current.hasDragged = true;
      }
      container.scrollLeft = dragStartRef.current.scrollLeft - deltaX;
    };

    const handleMouseUp = () => {
      setIsDragging(false);

      // Prevent accidental clicks on child elements only if a real drag occurred
      if (dragStartRef.current.hasDragged) {
        const preventClickCapture = (clickEvt: MouseEvent) => {
          clickEvt.stopPropagation();
          clickEvt.preventDefault();
        };
        window.addEventListener('click', preventClickCapture, { capture: true, once: true });
        setTimeout(() => {
          window.removeEventListener('click', preventClickCapture, { capture: true });
        }, 50);
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging]);

  return (
    <div
      className="border rounded-[var(--medium-BorderRadius)] overflow-hidden"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      {/* Top Horizontal Scroll Dragger Bar */}
      <div
        ref={topScrollRef}
        className={`w-full overflow-x-auto border-b top-table-scrollbar ${hasOverflow ? 'block' : 'hidden'}`}
        style={{
          borderColor: 'var(--border-subtle)',
          backgroundColor: 'transparent',
          height: '10px',
        }}
        title="Scroll horizontally to view columns"
      >
        <div style={{ width: `${scrollWidth}px`, height: '1px', minWidth: '100%' }} />
      </div>

      <div
        ref={bottomScrollRef}
        onMouseDown={handleMouseDown}
        className={`w-full overflow-x-auto draggable-table-container ${hasOverflow ? 'has-overflow' : ''} ${
          isDragging ? 'is-dragging select-none' : ''
        }`}
        style={{
          userSelect: isDragging ? 'none' : undefined,
          WebkitUserSelect: isDragging ? 'none' : undefined,
        }}
      >
        <table
          className={`antiTable pipeline-grid-table ${subTab === 'company' && !isYtSorting && !isEditorView ? 'amp-company-grid' : ''}`}
        >
          <thead>
            <tr
              style={{
                backgroundColor: 'var(--bg-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              <th className="w-8 sm:w-10 text-center align-middle">
                <div className="flex items-center justify-center">
                  {selectMenu ? (
                    <SelectMenu
                      pageIds={selectMenu.pageIds}
                      allIds={selectMenu.allIds}
                      selectedIds={selectedIds}
                      onChange={selectMenu.onChange}
                      noun={selectMenu.noun}
                    />
                  ) : (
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
                  )}
                </div>
              </th>
              <th className="font-caps-medium-12 w-[45px] min-w-[45px] text-center" style={{ color: 'var(--text-secondary)' }}>
                #
              </th>
              {isYtSorting ? (
                <>
                  <th className="font-caps-medium-12 min-w-[120px] sm:w-[15%]" style={{ color: 'var(--text-secondary)' }}>Company</th>
                  <th className="font-caps-medium-12 w-[80px] min-w-[80px]" style={{ color: 'var(--text-secondary)' }}>Socials</th>
                  <th className="font-caps-medium-12 w-[85px] min-w-[75px]" style={{ color: 'var(--text-secondary)' }}>
                    <div className="flex items-center gap-1">
                      <span>Subs</span>
                      {onToggleSubCountSort && (
                        <button
                          type="button"
                          onClick={onToggleSubCountSort}
                          className="w-4 h-4 rounded hover:bg-[var(--bg-surface-hover)] active:scale-95 transition-all cursor-pointer flex items-center justify-center"
                          style={{
                            backgroundColor: subCountSort !== 'original' ? 'var(--color-primary-transparent, rgba(99, 102, 241, 0.12))' : 'transparent',
                            color: subCountSort !== 'original' ? 'var(--color-primary)' : 'var(--text-muted)',
                          }}
                          title={`Sort by Subscribers: ${subCountSort === 'original' ? 'Original' : subCountSort === 'asc' ? 'Ascending (lowest first)' : 'Descending (highest first)'} (Click to change)`}
                        >
                          <SFIcon
                            icon={
                              subCountSort === 'asc'
                                ? sfChevronUp
                                : subCountSort === 'desc'
                                ? sfChevronDown
                                : sfArrowUpAndDown
                            }
                            className="w-3 h-3"
                          />
                        </button>
                      )}
                    </div>
                  </th>
                  <th className="font-caps-medium-12 w-[85px] min-w-[85px] text-center" style={{ color: 'var(--text-secondary)' }}>Videos</th>
                  <th className="font-caps-medium-12 w-[125px] min-w-[125px]" style={{ color: 'var(--text-secondary)' }}>Classification</th>
                  <th className="font-caps-medium-12 w-[110px] min-w-[110px]" style={{ color: 'var(--text-secondary)' }}>Potential</th>
                  <th className="font-caps-medium-12 w-[200px] min-w-[160px]" style={{ color: 'var(--text-secondary)' }}>Notes</th>
                  <th className="font-caps-medium-12 w-[210px] min-w-[190px]" style={{ color: 'var(--text-secondary)' }} title="The people the notes name">Prime POC</th>
                  <th className="font-caps-medium-12 text-right w-[75px] min-w-[75px]" style={{ color: 'var(--text-secondary)' }}>Actions</th>
                </>
              ) : isEditorView ? (
                subTab === 'company' ? (
                  /* Editor Company Tab: Company, Socials, Assigned, Edit Status, Notes, Links, Action */
                  <>
                    <th className="font-caps-medium-12 min-w-[140px]" style={{ color: 'var(--text-secondary)' }}>Company</th>
                    <th className="font-caps-medium-12 w-[85px] min-w-[85px]" style={{ color: 'var(--text-secondary)' }}>Socials</th>
                    <th className="font-caps-medium-12 min-w-[110px]" style={{ color: 'var(--text-secondary)' }}>Assigned</th>
                    <th className="font-caps-medium-12 min-w-[110px]" style={{ color: 'var(--text-secondary)' }}>Edit Status</th>
                    <th className="font-caps-medium-12 min-w-[90px]" style={{ color: 'var(--text-secondary)' }}>Notes</th>
                    <th className="font-caps-medium-12 min-w-[110px]" style={{ color: 'var(--text-secondary)' }}>Links</th>
                    <th className="font-caps-medium-12 text-right w-[80px] min-w-[80px]" style={{ color: 'var(--text-secondary)' }}>Action</th>
                  </>
                ) : (
                  /* Editor People Tab: Company, Name, Designation, Social, Email, Action */
                  <>
                    <th className="font-caps-medium-12 min-w-[140px]" style={{ color: 'var(--text-secondary)' }}>Company</th>
                    <th className="font-caps-medium-12 min-w-[130px]" style={{ color: 'var(--text-secondary)' }}>Name</th>
                    <th className="font-caps-medium-12 min-w-[110px]" style={{ color: 'var(--text-secondary)' }}>Designation</th>
                    <th className="font-caps-medium-12 w-[85px] min-w-[85px]" style={{ color: 'var(--text-secondary)' }}>Social</th>
                    <th className="font-caps-medium-12 min-w-[150px]" style={{ color: 'var(--text-secondary)' }}>Email</th>
                    <th className="font-caps-medium-12 text-right w-[80px] min-w-[80px]" style={{ color: 'var(--text-secondary)' }}>Action</th>
                  </>
                )
              ) : isActiveClients ? (
                subTab === 'company' ? (
                  /* Active Clients Company Tab: Company, Industry, Socials, POC, ICP, Strategy, Client Status, Notes, Action */
                  <>
                    <th className="font-caps-medium-12 min-w-[140px]" style={{ color: 'var(--text-secondary)' }}>Company</th>
                    <th className="font-caps-medium-12 min-w-[100px]" style={{ color: 'var(--text-secondary)' }}>Industry</th>
                    <th className="font-caps-medium-12 w-[85px] min-w-[85px]" style={{ color: 'var(--text-secondary)' }}>Socials</th>
                    <th className="font-caps-medium-12 min-w-[130px]" style={{ color: 'var(--text-secondary)' }}>Primary Contact</th>
                    <th className="font-caps-medium-12 min-w-[110px]" style={{ color: 'var(--text-secondary)' }}>ICP Tier</th>
                    <th className="font-caps-medium-12 min-w-[110px]" style={{ color: 'var(--text-secondary)' }}>Strategy</th>
                    <th className="font-caps-medium-12 min-w-[110px]" style={{ color: 'var(--text-secondary)' }}>Status</th>
                    <th className="font-caps-medium-12 min-w-[100px]" style={{ color: 'var(--text-secondary)' }}>Notes</th>
                    <th className="font-caps-medium-12 text-right w-[80px] min-w-[80px]" style={{ color: 'var(--text-secondary)' }}>Action</th>
                  </>
                ) : (
                  /* Active Clients People Tab: Company, Name, Designation, Social, Email, Action */
                  <>
                    <th className="font-caps-medium-12 min-w-[140px]" style={{ color: 'var(--text-secondary)' }}>Company</th>
                    <th className="font-caps-medium-12 min-w-[130px]" style={{ color: 'var(--text-secondary)' }}>Name</th>
                    <th className="font-caps-medium-12 min-w-[110px]" style={{ color: 'var(--text-secondary)' }}>Designation</th>
                    <th className="font-caps-medium-12 w-[85px] min-w-[85px]" style={{ color: 'var(--text-secondary)' }}>Social</th>
                    <th className="font-caps-medium-12 min-w-[150px]" style={{ color: 'var(--text-secondary)' }}>Email</th>
                    <th className="font-caps-medium-12 text-right w-[80px] min-w-[80px]" style={{ color: 'var(--text-secondary)' }}>Action</th>
                  </>
                )
              ) : subTab === 'company' ? (
                /* Outreach Company Tab Columns: Company, Industry, Socials (with Sales Navigator), Revenue, Employees, Campaign Stats, Notes, Prime POC, Action */
                <>
                  {/* Company, Industry and Notes share the spare width; the short columns stay at their content size */}
                  <th className="font-caps-medium-12 w-[15%] min-w-[140px]" style={{ color: 'var(--text-secondary)' }}>Company</th>
                  <th className="font-caps-medium-12 w-[12%] min-w-[120px]" style={{ color: 'var(--text-secondary)' }}>Industry</th>
                  <th className="font-caps-medium-12 w-[112px] min-w-[112px]" style={{ color: 'var(--text-secondary)' }} title="YouTube, LinkedIn, website, and Sales Navigator (the key decision makers for the company's size)">Socials</th>
                  <th className="font-caps-medium-12 w-[104px] min-w-[104px]" style={{ color: 'var(--text-secondary)' }}>Revenue</th>
                  <th className="font-caps-medium-12 w-[92px] min-w-[92px]" style={{ color: 'var(--text-secondary)' }} title="Employees, from the imported data">Employees</th>
                  <th className="font-caps-medium-12 w-[96px] min-w-[96px]" style={{ color: 'var(--text-secondary)' }}>Campaign</th>
                  <th className="font-caps-medium-12 w-[21%] min-w-[170px]" style={{ color: 'var(--text-secondary)' }}>Notes</th>
                  <th className="font-caps-medium-12 w-[21%] min-w-[200px]" style={{ color: 'var(--text-secondary)' }} title="The people the notes name. Tick founders, then use Find emails.">
                    <PrimePocHeader bulk={founderBulk} />
                  </th>
                  <th className="font-caps-medium-12 text-right w-[104px] min-w-[104px]" style={{ color: 'var(--text-secondary)' }}>Action</th>
                </>
              ) : (
                /* Outreach People Tab Columns: Company, C. Socials, Person's Name, Designation, P. Social, Subject 1-3, Email 1-5, Action */
                <>
                  <th className="font-caps-medium-12 w-[160px] min-w-[145px]" style={{ color: 'var(--text-secondary)' }}>Company</th>
                  <th className="font-caps-medium-12 w-[80px] min-w-[75px]" style={{ color: 'var(--text-secondary)' }}>C. Socials</th>
                  <th className="font-caps-medium-12 w-[130px] min-w-[110px]" style={{ color: 'var(--text-secondary)' }}>Person&apos;s Name</th>
                  <th className="font-caps-medium-12 w-[115px] min-w-[105px]" style={{ color: 'var(--text-secondary)' }}>Designation</th>
                  <th className="font-caps-medium-12 w-[100px] min-w-[95px]" style={{ color: 'var(--text-secondary)' }}>P. Social</th>
                  <th className="font-caps-medium-12 min-w-[160px]" style={{ color: 'var(--text-secondary)' }}>Subject 1</th>
                  <th className="font-caps-medium-12 min-w-[160px]" style={{ color: 'var(--text-secondary)' }}>Subject 2</th>
                  <th className="font-caps-medium-12 min-w-[160px]" style={{ color: 'var(--text-secondary)' }}>Subject 3</th>
                  <th className="font-caps-medium-12 min-w-[180px]" style={{ color: 'var(--text-secondary)' }}>Email 1</th>
                  <th className="font-caps-medium-12 min-w-[180px]" style={{ color: 'var(--text-secondary)' }}>Email 2</th>
                  <th className="font-caps-medium-12 min-w-[180px]" style={{ color: 'var(--text-secondary)' }}>Email 3</th>
                  <th className="font-caps-medium-12 min-w-[180px]" style={{ color: 'var(--text-secondary)' }}>Email 4</th>
                  <th className="font-caps-medium-12 min-w-[180px]" style={{ color: 'var(--text-secondary)' }}>Email 5</th>
                  <th className="font-caps-medium-12 text-right w-[80px] min-w-[80px]" style={{ color: 'var(--text-secondary)' }}>Action</th>
                </>
              )}
            </tr>
          </thead>
          <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
            {paginatedGuests.length === 0 ? (
              <tr>
                <td
                  colSpan={isYtSorting ? 10 : isEditorView ? (subTab === 'company' ? 9 : 7) : isActiveClients ? (subTab === 'company' ? 11 : 7) : subTab === 'company' ? 11 : 15}
                  className="p-8 text-center"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {isActiveClients
                    ? 'No active clients found. Convert leads in the Lead Pipeline to see them here.'
                    : isEditorView
                      ? 'No leads are assigned for editing yet.'
                      : 'No leads match the current filters. Use "Add Lead" to create a prospect.'}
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
                    rowIndex={pageOffset + index + 1}
                    isSelected={isSelected}
                    canManageLeads={rowCanManage}
                    onSelectOne={onSelectOne}
                    onUpdateField={onUpdateField}
                    onDeleteLead={onDeleteLead}
                    onEditLead={onEditLead}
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
                      rowIndex={pageOffset + index + 1}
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
                      onEditLead={onEditLead}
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
                      rowIndex={pageOffset + index + 1}
                      isSelected={isSelected}
                      canManageLeads={rowCanManage}
                      onSelectOne={onSelectOne}
                      onUpdateField={onUpdateField}
                      onDeleteLead={onDeleteLead}
                      onEditLead={onEditLead}
                      onEditEmails={onEditEmails}
                    />
                  );
                })
              )
            ) : isActiveClients ? (
              subTab === 'company' ? (
                companyGroups.map((group, index) => {
                  const isSelected = group.people.every((p) => selectedIds.includes(p.id));
                  const rowCanManage = canManageLeads && (canEditLead ? canEditLead(group.primaryLead) : true);
                  return (
                    <ActiveClientsTableRow
                      key={group.companyKey}
                      companyGroup={group}
                      rowIndex={pageOffset + index + 1}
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
                      rowIndex={pageOffset + index + 1}
                      isSelected={isSelected}
                      canManageLeads={rowCanManage}
                      onSelectOne={onSelectOne}
                      onUpdateField={onUpdateField}
                      onDeleteLead={onDeleteLead}
                      onEditLead={onEditLead}
                      onEditEmails={onEditEmails}
                    />
                  );
                })
              )
            ) : subTab === 'company' ? (
              companyGroups.map((group, index) => {
                const isSelected = selectedIds.includes(group.primaryLead.id);
                const rowCanManage = canManageLeads && (canEditLead ? canEditLead(group.primaryLead) : true);
                return (
                  <CompanyTableRow
                    key={group.companyKey}
                    companyGroup={group}
                    rowIndex={pageOffset + index + 1}
                    isSelected={isSelected}
                    canManageLeads={rowCanManage}
                    activeStatuses={activeStatuses}
                    onSelectCompany={() => {
                      const groupIds = group.people.map((p) => p.id);
                      if (onSelectCompanyGroup) {
                        onSelectCompanyGroup(group.companyKey, groupIds, group.primaryLead.id);
                      } else {
                        onSelectOne(group.primaryLead.id);
                      }
                    }}
                    onUpdateField={onUpdateField}
                    onDeleteLead={onDeleteLead}
                    onEditLead={onEditLead}
                    onEditNotes={onEditNotes}
                    onViewCompanyPeople={(companyName) => {
                      if (onViewCompanyPeople) {
                        onViewCompanyPeople(companyName);
                      } else if (onSwitchSubTab) {
                        onSwitchSubTab('people');
                      }
                    }}
                    founderSel={founderSel}
                    onToggleFounder={onToggleFounder}
                  />
                );
              })
            ) : (
              paginatedGuests.map((guest, index) => {
                const isSelected = selectedIds.includes(guest.id);
                const rowCanManage = canManageLeads && (canEditLead ? canEditLead(guest) : true);
                const coKey = (guest.company && guest.company.trim()) ? guest.company.trim().toLowerCase() : '';
                const companyGroup = coKey ? companyGroupMap.get(coKey) : undefined;
                return (
                  <PeopleTableRow
                    key={guest.id}
                    guest={guest}
                    rowIndex={pageOffset + index + 1}
                    isSelected={isSelected}
                    canManageLeads={rowCanManage}
                    onSelectOne={onSelectOne}
                    onUpdateField={onUpdateField}
                    onDeleteLead={onDeleteLead}
                    onEditLead={onEditLead}
                    onEditEmails={onEditEmails}
                    companyGroup={companyGroup}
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
