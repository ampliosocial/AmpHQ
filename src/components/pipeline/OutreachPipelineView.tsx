'use client';

import React, { useState, useMemo, useCallback } from 'react';
import { Guest, LeadSet, UserRole } from '@/types/crm';
import { LEAD_STATUSES } from '@/lib/constants';
import { usePipelineData } from '@/hooks/usePipelineData';
import dynamic from 'next/dynamic';
import PipelineMetricCards from '@/components/pipeline/PipelineMetricCards';
import PipelineToolbar from '@/components/pipeline/PipelineToolbar';
import PipelineFilterBar from '@/components/pipeline/PipelineFilterBar';
import PipelineTable from '@/components/pipeline/PipelineTable';
import FindPeopleModal from '@/components/pipeline/FindPeopleModal';
import FindEmailModal from '@/components/pipeline/FindEmailModal';
import FindFoundersEmailsModal, { FIND_PANEL_SPACE } from '@/components/pipeline/FindFoundersEmailsModal';
import type { FounderBulk } from '@/components/pipeline/PrimePocHeader';
import { buildFounderTargets, foundersToCsv, isSearchable, type FounderTarget } from '@/lib/founders';
import { orderPeopleByCompany } from '@/lib/pipelineOrder';

const AddLeadModal = dynamic(() => import('@/components/pipeline/AddLeadModal'), { ssr: false });
const EditLeadModal = dynamic(() => import('@/components/pipeline/EditLeadModal'), { ssr: false });
const ManageEmailsModal = dynamic(() => import('@/components/pipeline/ManageEmailsModal'), { ssr: false });
const CreateSetModal = dynamic(() => import('@/components/pipeline/CreateSetModal'), { ssr: false });
const SetDetailsModal = dynamic(() => import('@/components/pipeline/SetDetailsModal'), { ssr: false });
const LeadNotesModal = dynamic(() => import('@/components/pipeline/LeadNotesModal'), { ssr: false });
const LeadLinksModal = dynamic(() => import('@/components/pipeline/LeadLinksModal'), { ssr: false });
const ConfirmModal = dynamic(() => import('@/components/common/ConfirmModal'), { ssr: false });
const DuplicateConfirmModal = dynamic(() => import('@/components/pipeline/DuplicateConfirmModal'), { ssr: false });

interface LeadPipelineViewProps {
  initialGuests: Guest[];
  initialSets?: LeadSet[];
  currentUserRole?: UserRole;
  isEditorPipeline?: boolean;
  editorsList?: { id: string; name: string }[];
  showMetrics?: boolean;
  pipelineType?: 'lead' | 'yt_sorting';
  currentUserName?: string;
  currentUserId?: string;
  initialSetId?: string;
}

export default function LeadPipelineView({
  initialGuests,
  initialSets = [],
  currentUserRole = 'agency_owner',
  isEditorPipeline = false,
  editorsList,
  showMetrics = true,
  pipelineType = 'lead',
  currentUserName,
  currentUserId,
  initialSetId,
}: LeadPipelineViewProps) {
  const {
    guests,
    setGuests,
    sets,
    selectedSetId,
    handleSelectSet,
    activeTab,
    handleTabChange,
    searchQuery,
    setSearchQuery,
    statusFilter,
    setStatusFilter,
    potentialFilter,
    setPotentialFilter,
    selectedIds,
    setSelectedIds,
    currentPage,
    setCurrentPage,
    pageSize,
    filteredGuests,
    nextSetNumber,
    loadingOperation,
    toast,
    dismissToast,
    confirmModalConfig,
    setConfirmModalConfig,
    duplicateModalConfig,
    setDuplicateModalConfig,
    handleCreateSet,
    handleUpdateSet,
    handleDeleteSet,
    handleAddLead,
    handleUpdateField,
    handleDelete,
    handleBulkDelete,
    handleClearSelection,
    handleSelectOne,
    importLeadsFromFile,
    importPOCsFromFile,
    handleExportExcel,
    handleExportCSV,
    metrics,
    canManageLeads,
    canEditLead,
    isReadOnlyEditorTable,
    isEditorView,
    isYtSorting,
    isOwnerOfSelectedSet,
  } = usePipelineData({
    initialGuests,
    initialSets,
    currentUserRole,
    isEditorPipeline,
    pipelineType,
    currentUserName,
    currentUserId,
    initialSetId,
  });

  // Sub-tab view state: 'company' | 'people'
  const [subTab, setSubTab] = useState<'company' | 'people'>('company');
  // Dedicated company filter for POC drill-down (does not pollute search bar)
  const [focusedCompany, setFocusedCompany] = useState<string | null>(null);

  // Helper to determine if a guest record is an actual individual person (POC)
  // A person record MUST have a real person name that is not empty and not equal to the company name
  const isPersonLead = useCallback((g: Guest) => {
    const coLower = (g.company || '').trim().toLowerCase();
    const nameLower = (g.name || '').trim().toLowerCase();
    return Boolean(nameLower && nameLower !== coLower);
  }, []);

  // Find email by name for a channel's founder or C-level host (envelope next to the green dot).
  // Prime POC: founders ticked for Find emails, and the bulk search window
  const [founderSel, setFounderSel] = useState<Set<string>>(() => new Set());
  const [findPanelOpen, setFindPanelOpen] = useState(false);
  const [bulkFind, setBulkFind] = useState<{ targets: FounderTarget[]; scope: 'selected' | 'all' } | null>(null);
  // Find by Name: one person's email from their name and the company domain, for any company in view.
  const [findByName, setFindByName] = useState<{ companies: Guest[]; company?: Guest } | null>(null);

  // Find People (Oppora): runs on the selected companies, or every company in view.
  const [isFindOpen, setIsFindOpen] = useState(false);
  const [findTargets, setFindTargets] = useState<Guest[]>([]);
  const [findFromSelection, setFindFromSelection] = useState(false);
  const canFindPeople = pipelineType === 'lead' && !isEditorPipeline;
  const openFindPeople = () => {
    const companyRows = filteredGuests.filter((g) => !isPersonLead(g));
    const selected = companyRows.filter((g) => selectedIds.includes(g.id));
    setFindTargets(selected.length > 0 ? selected : companyRows);
    setFindFromSelection(selected.length > 0);
    setIsFindOpen(true);
  };
  const openFindByName = () => {
    const companyRows = filteredGuests.filter((g) => !isPersonLead(g) && (g.company || '').trim());
    const selected = companyRows.filter((g) => selectedIds.includes(g.id));
    setFindByName({ companies: companyRows, company: selected.length === 1 ? selected[0] : undefined });
  };
  const handleFindPeopleDone = useCallback(
    (people: Guest[], updatedCompanies: Guest[]) => {
      const updated = new Map(updatedCompanies.map((g) => [g.id, g]));
      setGuests((prev) => [
        ...people,
        ...prev.map((g) => (updated.has(g.id) ? { ...g, ...updated.get(g.id) } : g)),
      ]);
    },
    [setGuests]
  );

  // Compute distinct company counts and people count within filtered scope
  const { distinctCompanyCount, peopleCount } = useMemo(() => {
    const companies = new Set<string>();
    let personTotal = 0;
    filteredGuests.forEach((g) => {
      if (isPersonLead(g)) {
        personTotal += 1;
      } else {
        const co = g.company?.trim();
        if (co) {
          companies.add(co.toLowerCase());
        } else {
          companies.add(`solo_${g.id}`);
        }
      }
    });
    return {
      distinctCompanyCount: companies.size,
      peopleCount: personTotal,
    };
  }, [filteredGuests, isPersonLead]);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isCreateSetModalOpen, setIsCreateSetModalOpen] = useState(false);
  const [isSetDetailsModalOpen, setIsSetDetailsModalOpen] = useState(false);
  const [editingEmailsLead, setEditingEmailsLead] = useState<Guest | null>(null);
  const [editingNotesLead, setEditingNotesLead] = useState<Guest | null>(null);
  const [editingLinksLead, setEditingLinksLead] = useState<Guest | null>(null);
  const [editingLead, setEditingLead] = useState<Guest | null>(null);

  const activeSet = useMemo(() => {
    if (selectedSetId === 'all' || selectedSetId === 'unassigned') return null;
    return sets.find((set) => set.id === selectedSetId) || null;
  }, [selectedSetId, sets]);

  const activeSetName = useMemo(() => {
    if (selectedSetId === 'all') return 'All Leads';
    if (selectedSetId === 'unassigned') return 'Unassigned Leads';
    if (!activeSet) return 'Selected Set';
    return activeSet.set_name || `Set #${activeSet.set_number}`;
  }, [selectedSetId, activeSet]);

  const activeSetOwner = useMemo(() => {
    if (activeSet?.creator_name?.trim()) return activeSet.creator_name.trim();
    if (selectedSetId === 'all') return 'All sets';
    if (selectedSetId === 'unassigned') return 'Unassigned';
    return 'Agency Admin';
  }, [activeSet, selectedSetId]);

  const activeSetDates = useMemo(() => {
    const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const fmt = (dStr?: string) => {
      if (!dStr) return null;
      try {
        const d = new Date(dStr);
        if (isNaN(d.getTime())) return null;
        const month = MONTHS[d.getUTCMonth()];
        const day = d.getUTCDate();
        const year = d.getUTCFullYear();
        return `${month} ${day}, ${year}`;
      } catch {
        return null;
      }
    };

    if (activeSet) {
      return {
        created: fmt(activeSet.created_at) || 'Recently',
        updated: fmt(activeSet.updated_at) || fmt(activeSet.created_at) || 'Recently',
      };
    }

    const scoped =
      selectedSetId === 'unassigned'
        ? guests.filter((g) => !g.set_id)
        : guests;

    if (scoped.length === 0) {
      return { created: '—', updated: '—' };
    }

    const createdTimes = scoped.map((g) => new Date(g.created_at).getTime()).filter((t) => !isNaN(t));
    const updatedTimes = scoped.map((g) => new Date(g.updated_at || g.created_at).getTime()).filter((t) => !isNaN(t));

    const earliestCreated = createdTimes.length > 0 ? fmt(new Date(Math.min(...createdTimes)).toISOString()) : '—';
    const latestUpdated = updatedTimes.length > 0 ? fmt(new Date(Math.max(...updatedTimes)).toISOString()) : '—';

    return {
      created: earliestCreated || '—',
      updated: latestUpdated || '—',
    };
  }, [activeSet, selectedSetId, guests]);

  const activeSetEditors = useMemo(() => {
    if (!activeSet || !activeSet.allowed_user_ids || activeSet.allowed_user_ids.length === 0) {
      return [];
    }
    return activeSet.allowed_user_ids.map((uid) => {
      const match = editorsList?.find((e) => e.id === uid);
      return match?.name || `User ${uid.slice(0, 6)}`;
    });
  }, [activeSet, editorsList]);

  // Handle selecting a company group: select only the primary company record ID so 1 company = 1 selected
  const handleSelectCompanyGroup = (_companyKey: string, leadIds: string[], primaryLeadId?: string) => {
    const targetId = primaryLeadId || leadIds[0];
    if (!targetId) return;
    const isSelected = selectedIds.includes(targetId);
    if (isSelected) {
      // Deselect company and any of its associated people
      const leadIdSet = new Set(leadIds);
      setSelectedIds((prev) => prev.filter((id) => !leadIdSet.has(id)));
    } else {
      // Select only the company primary lead
      setSelectedIds((prev) => Array.from(new Set([...prev, targetId])));
    }
  };

  // Handle switching sub-tabs: clicking People tab directly shows all people (clears company focus), resets page to 1, and clears selection
  const handleSubTabChange = (newSubTab: 'company' | 'people') => {
    if (newSubTab === 'people') {
      setFocusedCompany(null);
    }
    setSelectedIds([]);
    setCurrentPage(1);
    setSubTab(newSubTab);
  };

  // Handle clicking POC button on a company: switch to People tab showing ONLY that company's people (no search bar text)
  const handleViewCompanyPeople = (companyName: string) => {
    if (companyName && companyName !== '—') {
      setFocusedCompany(companyName);
    } else {
      setFocusedCompany(null);
    }
    setCurrentPage(1);
    setSubTab('people');
  };

  // Compute guests to display based on active subTab and optional focusedCompany
  // Every row of the current tab in # order (all pages); displayedGuests is one page of it
  const tabAllGuests = useMemo(() => {
    if (subTab === 'people') {
      // People tab should ONLY display actual individual people, never pure company records,
      // listed in the same company order as the Company tab.
      const allPeople = orderPeopleByCompany(
        filteredGuests.filter(isPersonLead),
        filteredGuests.filter((g) => !isPersonLead(g))
      );
      const filteredPeople = focusedCompany
        ? allPeople.filter((g) => (g.company || '').trim().toLowerCase() === focusedCompany.trim().toLowerCase())
        : allPeople;
      return filteredPeople;
    }

    // Company tab: strictly show company records (exclude imported POC people records so company table and its rows NEVER change!)
    // Deduplicate by company name so only distinct companies are paginated
    const companyRecords = filteredGuests.filter((g) => !isPersonLead(g));
    const seen = new Set<string>();
    const distinctCompanyLeads: Guest[] = [];
    companyRecords.forEach((g) => {
      const key = g.company?.trim().toLowerCase() || `solo_${g.id}`;
      if (!seen.has(key)) {
        seen.add(key);
        distinctCompanyLeads.push(g);
      }
    });

    return distinctCompanyLeads;
  }, [subTab, focusedCompany, filteredGuests, isPersonLead]);

  const displayedGuests = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return tabAllGuests.slice(startIndex, startIndex + pageSize);
  }, [tabAllGuests, currentPage, pageSize]);

  const tabAllIds = useMemo(() => tabAllGuests.map((g) => g.id), [tabAllGuests]);

  // Prime POC: every person the notes name in this view (all pages), for ticking, bulk Find emails and download
  const founderTargets = useMemo(
    () => (pipelineType === 'lead' && !isEditorPipeline && subTab === 'company' ? buildFounderTargets(tabAllGuests, filteredGuests) : []),
    [pipelineType, isEditorPipeline, subTab, tabAllGuests, filteredGuests]
  );
  const searchableFounders = useMemo(() => founderTargets.filter(isSearchable), [founderTargets]);
  const tickedFounders = useMemo(() => searchableFounders.filter((t) => founderSel.has(t.key)), [searchableFounders, founderSel]);
  const toggleFounder = (key: string) =>
    setFounderSel((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  const downloadFounders = () => {
    const rows = tickedFounders.length > 0 ? founderTargets.filter((t) => founderSel.has(t.key)) : founderTargets;
    const setName = sets.find((s) => s.id === selectedSetId)?.set_name || 'leads';
    const blob = new Blob(['\uFEFF' + foundersToCsv(rows)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `prime-poc-${setName.replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'leads'}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };
  const founderBulk: FounderBulk | undefined =
    canFindPeople && canManageLeads && subTab === 'company'
      ? {
          selectableCount: searchableFounders.length,
          companyCount: new Set(searchableFounders.map((t) => t.companyKey)).size,
          selectedCount: tickedFounders.length,
          onToggleAll: (checked) => setFounderSel(checked ? new Set(searchableFounders.map((t) => t.key)) : new Set()),
          onFindSelected: () => {
            if (tickedFounders.length > 0) setBulkFind({ targets: tickedFounders, scope: 'selected' });
          },
          onFindAll: () => {
            if (searchableFounders.length > 0) setBulkFind({ targets: searchableFounders, scope: 'all' });
          },
          onDownload: downloadFounders,
        }
      : undefined;

  // Compute visible items IDs on current page/tab for Select All (13 on company page, up to 20 on people page)
  const currentTabVisibleIds = useMemo(() => {
    return displayedGuests.map((g) => g.id);
  }, [displayedGuests]);

  const isTabAllSelected =
    currentTabVisibleIds.length > 0 && currentTabVisibleIds.every((id) => selectedIds.includes(id));
  const isTabSomeSelected =
    currentTabVisibleIds.length > 0 &&
    currentTabVisibleIds.some((id) => selectedIds.includes(id)) &&
    !isTabAllSelected;

  const handleSubTabSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...currentTabVisibleIds])));
    } else {
      const toRemove = new Set(currentTabVisibleIds);
      setSelectedIds((prev) => prev.filter((id) => !toRemove.has(id)));
    }
  };

  // Compute tab-aware total pages and filtered counts
  const tabFilteredTotal = useMemo(() => {
    if (subTab === 'people') {
      if (focusedCompany) {
        const matchCo = focusedCompany.trim().toLowerCase();
        return filteredGuests.filter((g) => isPersonLead(g) && (g.company || '').trim().toLowerCase() === matchCo).length;
      }
      return peopleCount;
    }
    return distinctCompanyCount;
  }, [subTab, focusedCompany, filteredGuests, isPersonLead, peopleCount, distinctCompanyCount]);

  const tabTotalPages = Math.max(1, Math.ceil(tabFilteredTotal / pageSize));

  return (
    <div
      className="space-y-4 w-full min-w-0 relative transition-[padding] duration-200 ease-out"
      style={{ paddingRight: findPanelOpen ? FIND_PANEL_SPACE : 0 }}
    >
      {/* Centered Loading Overlay (Full-screen blocking, no click-through) */}
      {loadingOperation && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/20 backdrop-blur-[2px] animate-in fade-in duration-150 pointer-events-auto select-none">
          <div className="ui-card flex items-center gap-3 px-4 py-3" role="status"><div className="amp-cube-wrap" aria-hidden><div className="amp-cube"><span /><span /><span /><span /><span /><span /></div><i /></div><span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-secondary)' }}>Working on it…</span></div>
        </div>
      )}

      {/* Top Pipeline Metric Cards */}
      {showMetrics && (
        <PipelineMetricCards
          metrics={metrics}
          activeSetName={activeSetName}
          activeSetOwner={activeSetOwner}
          activeSetDates={activeSetDates}
          activeSetEditors={activeSetEditors}
        />
      )}

      {/* Action Toolbar */}
      <PipelineToolbar
        selectedIds={selectedIds}
        totalLeadsCount={guests.length}
        sets={sets}
        selectedSetId={selectedSetId}
        canManageLeads={canManageLeads}
        canDeleteSet={isOwnerOfSelectedSet}
        onSelectSet={handleSelectSet}
        onBulkDelete={handleBulkDelete}
        onClearSelection={handleClearSelection}
        onCreateSetOpen={() => setIsCreateSetModalOpen(true)}
        onSetDetailsOpen={() => setIsSetDetailsModalOpen(true)}
        onDeleteSet={handleDeleteSet}
        onExportExcel={() => {
          if (subTab === 'people') {
            const allPeople = filteredGuests.filter(isPersonLead);
            const peopleTargets = focusedCompany
              ? allPeople.filter((g) => (g.company || '').trim().toLowerCase() === focusedCompany.trim().toLowerCase())
              : allPeople;
            const customTargets = selectedIds.length > 0
              ? peopleTargets.filter((g) => selectedIds.includes(g.id))
              : peopleTargets;
            handleExportExcel(activeSetName, { subTab: 'people', customTargets });
          } else {
            handleExportExcel(activeSetName, { subTab: 'company' });
          }
        }}
        onExportCSV={() => {
          if (subTab === 'people') {
            const allPeople = filteredGuests.filter(isPersonLead);
            const peopleTargets = focusedCompany
              ? allPeople.filter((g) => (g.company || '').trim().toLowerCase() === focusedCompany.trim().toLowerCase())
              : allPeople;
            const customTargets = selectedIds.length > 0
              ? peopleTargets.filter((g) => selectedIds.includes(g.id))
              : peopleTargets;
            handleExportCSV(activeSetName, { subTab: 'people', customTargets });
          } else {
            handleExportCSV(activeSetName, { subTab: 'company' });
          }
        }}
        onAddSingleLead={() => setIsAddModalOpen(true)}
        onBulkImportFile={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            importLeadsFromFile(file);
          }
          e.target.value = '';
        }}
      />

      {/* Filter Bar with Tabs, Search, and Pagination */}
      <PipelineFilterBar
        isYtSorting={isYtSorting}
        isEditorView={isEditorView}
        activeTab={activeTab}
        onTabChange={handleTabChange}
        allGuests={guests}
        selectedSetId={selectedSetId}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        statusFilter={statusFilter}
        onStatusChange={setStatusFilter}
        potentialFilter={potentialFilter}
        onPotentialChange={setPotentialFilter}
        currentPage={currentPage}
        totalPages={tabTotalPages}
        onPrevPage={() => setCurrentPage((p) => Math.max(1, p - 1))}
        onNextPage={() => setCurrentPage((p) => Math.min(tabTotalPages, p + 1))}
        subTab={subTab}
        onSubTabChange={handleSubTabChange}
        companyCount={distinctCompanyCount}
        peopleCount={peopleCount}
        focusedCompany={focusedCompany || undefined}
        onClearFocusedCompany={() => setFocusedCompany(null)}
        onImportPOCs={(file) => importPOCsFromFile(file)}
        onFindPeople={canFindPeople ? openFindPeople : undefined}
        onFindByName={canFindPeople ? openFindByName : undefined}
        showStrategyTabs={false}
        activeStatuses={[]}
        canManageLeads={canManageLeads}
      />

      {/* Interactive Table */}
      <PipelineTable
        isYtSorting={false}
        isEditorView={false}
        isReadOnlyEditorTable={isReadOnlyEditorTable}
        canManageLeads={canManageLeads}
        canEditLead={canEditLead}
        paginatedGuests={displayedGuests}
        allGuests={filteredGuests}
        selectedIds={selectedIds}
        isAllFilteredSelected={isTabAllSelected}
        isSomeFilteredSelected={isTabSomeSelected}
        activeStatuses={LEAD_STATUSES}
        onSelectAll={handleSubTabSelectAll}
        selectMenu={{
          pageIds: currentTabVisibleIds,
          allIds: tabAllIds,
          onChange: setSelectedIds,
          noun: subTab === 'people' ? 'people' : 'companies',
        }}
        onSelectOne={handleSelectOne}
        onUpdateField={handleUpdateField}
        onDeleteLead={handleDelete}
        onEditEmails={setEditingEmailsLead}
        onEditNotes={setEditingNotesLead}
        onEditLinks={setEditingLinksLead}
        onEditLead={setEditingLead}
        totalFilteredCount={tabFilteredTotal}
        totalSetCount={tabFilteredTotal}
        currentPage={currentPage}
        pageSize={pageSize}
        subTab={subTab}
        onSwitchSubTab={handleSubTabChange}
        onSelectCompanyGroup={handleSelectCompanyGroup}
        onViewCompanyPeople={handleViewCompanyPeople}
        founderBulk={founderBulk}
        founderSel={founderSel}
        onToggleFounder={founderBulk ? toggleFounder : undefined}
      />

      {/* Add Lead Modal */}
      <AddLeadModal
        isOpen={isAddModalOpen}
        sets={sets}
        activeSetId={selectedSetId}
        isYtSorting={false}
        onClose={() => setIsAddModalOpen(false)}
        onSubmit={handleAddLead}
      />

      {/* Edit Lead Modal */}
      {editingLead && (
        <EditLeadModal
          isOpen={!!editingLead}
          lead={editingLead}
          sets={sets}
          isYtSorting={false}
          onClose={() => setEditingLead(null)}
          onSave={async (leadId, fields) => {
            for (const [key, value] of Object.entries(fields)) {
              await handleUpdateField(leadId, key as keyof Guest, value);
            }
            setEditingLead(null);
          }}
        />
      )}

      {/* Manage Emails Modal */}
      {editingEmailsLead && (
        <ManageEmailsModal
          isOpen={!!editingEmailsLead}
          leadName={editingEmailsLead.name}
          currentEmail={editingEmailsLead.email || ''}
          onClose={() => setEditingEmailsLead(null)}
          onSave={async (emailString) => {
            if (editingEmailsLead) {
              await handleUpdateField(editingEmailsLead.id, 'email', emailString);
            }
          }}
        />
      )}

      {/* Create Set Modal */}
      <CreateSetModal
        isOpen={isCreateSetModalOpen}
        nextSetNumber={nextSetNumber}
        creatorName={currentUserName}
        onClose={() => setIsCreateSetModalOpen(false)}
        onSubmit={handleCreateSet}
      />

      {/* Set Details Modal */}
      {selectedSetId !== 'all' && selectedSetId !== 'unassigned' && (
        <SetDetailsModal
          isOpen={isSetDetailsModalOpen}
          set={sets.find((s) => s.id === selectedSetId) || null}
          leadCount={(() => {
            const setGuests = guests.filter((g) => g.set_id === selectedSetId);
            const coSet = new Set<string>();
            setGuests.forEach((g) => {
              if (!isPersonLead(g)) {
                coSet.add(g.company?.trim().toLowerCase() || `solo_${g.id}`);
              }
            });
            return coSet.size > 0 ? coSet.size : setGuests.length;
          })()}
          currentUserId={currentUserId}
          currentUserName={currentUserName}
          currentUserRole={currentUserRole}
          usersList={editorsList}
          onClose={() => setIsSetDetailsModalOpen(false)}
          onUpdate={handleUpdateSet}
          onDelete={handleDeleteSet}
        />
      )}

      {/* Links Modal */}
      {editingLinksLead && (
        <LeadLinksModal
          isOpen={!!editingLinksLead}
          leadName={editingLinksLead.name}
          leadCompany={editingLinksLead.company}
          initialLink={editingLinksLead.episode_link || ''}
          readOnly={isReadOnlyEditorTable || (editingLinksLead ? !canEditLead(editingLinksLead) : false)}
          onClose={() => setEditingLinksLead(null)}
          onSave={async (newLink) => {
            if (editingLinksLead) {
              await handleUpdateField(editingLinksLead.id, 'episode_link', newLink);
            }
          }}
        />
      )}

      {/* Notes Modal */}
      {editingNotesLead && (
        <LeadNotesModal
          isOpen={!!editingNotesLead}
          leadName={editingNotesLead.name}
          leadCompany={editingNotesLead.company}
          initialNotes={editingNotesLead.notes || ''}
          hidePeopleLines
          readOnly={isReadOnlyEditorTable || !canManageLeads || (editingNotesLead ? !canEditLead(editingNotesLead) : false)}
          onClose={() => setEditingNotesLead(null)}
          onSave={async (newNotes) => {
            if (editingNotesLead) {
              await handleUpdateField(editingNotesLead.id, 'notes', newNotes);
            }
          }}
        />
      )}

      {bulkFind && (
        <FindFoundersEmailsModal
          targets={bulkFind.targets}
          scope={bulkFind.scope}
          leftOut={{
            noName: bulkFind.scope === 'all' ? founderTargets.filter((t) => !t.person.named).length : 0,
            added: bulkFind.scope === 'all' ? founderTargets.filter((t) => t.person.named && t.added).length : 0,
          }}
          onClose={() => {
            setBulkFind(null);
            setFounderSel(new Set());
          }}
          onAdded={(person) => setGuests((prev) => [person, ...prev])}
          onDock={setFindPanelOpen}
        />
      )}

      {findByName && (
        <FindEmailModal
          company={findByName.company}
          companies={findByName.companies}
          onClose={() => setFindByName(null)}
          onAdded={(person) => setGuests((prev) => [person, ...prev])}
        />
      )}

      {/* Find People (Oppora) */}
      {isFindOpen && (
        <FindPeopleModal
          companies={findTargets}
          fromSelection={findFromSelection}
          onClose={() => {
            setIsFindOpen(false);
            handleClearSelection();
          }}
          onRunDone={handleFindPeopleDone}
        />
      )}

      {/* Confirmation Modal */}
      <ConfirmModal
        isOpen={confirmModalConfig.isOpen}
        onClose={() => setConfirmModalConfig((prev) => ({ ...prev, isOpen: false }))}
        title={confirmModalConfig.title}
        message={confirmModalConfig.message}
        type={confirmModalConfig.type}
        confirmText={confirmModalConfig.confirmText}
        cancelText={confirmModalConfig.cancelText}
        onConfirm={confirmModalConfig.onConfirm}
        actions={confirmModalConfig.actions}
      />

      {/* Duplicate Leads Confirmation Modal */}
      <DuplicateConfirmModal
        isOpen={duplicateModalConfig.isOpen}
        onClose={() => setDuplicateModalConfig((prev) => ({ ...prev, isOpen: false }))}
        duplicates={duplicateModalConfig.duplicates}
        totalLeadsCount={duplicateModalConfig.totalLeadsCount}
        onConfirmYes={duplicateModalConfig.onConfirmYes}
        onConfirmNo={duplicateModalConfig.onConfirmNo}
        onCancel={duplicateModalConfig.onCancel}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-3.5 py-2.5 rounded-[var(--radius-lg)] border transition-all duration-300 ${
            toast.isExiting ? 'opacity-0 translate-y-2' : 'opacity-100 translate-y-0'
          }`}
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor:
              toast.type === 'danger'
                ? 'rgba(239, 68, 68, 0.4)'
                : toast.type === 'info'
                  ? 'rgba(59, 130, 246, 0.4)'
                  : 'rgba(16, 185, 129, 0.4)',
          }}
        >
          <div
            className="w-2 h-2 rounded-full flex-none"
            style={{
              backgroundColor:
                toast.type === 'danger'
                  ? '#ef4444'
                  : toast.type === 'info'
                    ? '#3b82f6'
                    : '#10b981',
            }}
          />
          <p
            className="text-xs font-semibold"
            style={{ color: 'var(--text-primary)' }}
          >
            {toast.message}
          </p>
          <button
            type="button"
            onClick={dismissToast}
            className="p-1 rounded-[var(--radius-sm)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer"
            title="Dismiss"
          >
            
          </button>
        </div>
      )}
    </div>
  );
}
