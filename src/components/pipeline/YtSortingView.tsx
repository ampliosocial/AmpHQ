'use client';

import React, { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Guest, LeadSet, UserRole } from '@/types/crm';
import { usePipelineData } from '@/hooks/usePipelineData';
import { createLeadSetAction } from '@/actions/sets';
import { bulkImportGuestsAction } from '@/actions/leads';
import dynamic from 'next/dynamic';
import PipelineToolbar from '@/components/pipeline/PipelineToolbar';
import PipelineFilterBar from '@/components/pipeline/PipelineFilterBar';
import PipelineTable from '@/components/pipeline/PipelineTable';

const AddLeadModal = dynamic(() => import('@/components/pipeline/AddLeadModal'), { ssr: false });
const EditLeadModal = dynamic(() => import('@/components/pipeline/EditLeadModal'), { ssr: false });
const CreateSetModal = dynamic(() => import('@/components/pipeline/CreateSetModal'), { ssr: false });
const SetDetailsModal = dynamic(() => import('@/components/pipeline/SetDetailsModal'), { ssr: false });
const LeadNotesModal = dynamic(() => import('@/components/pipeline/LeadNotesModal'), { ssr: false });
const ConfirmModal = dynamic(() => import('@/components/common/ConfirmModal'), { ssr: false });
const DuplicateConfirmModal = dynamic(() => import('@/components/pipeline/DuplicateConfirmModal'), { ssr: false });

interface YtSortingViewProps {
  initialGuests: Guest[];
  initialSets?: LeadSet[];
  currentUserRole?: UserRole;
  editorsList?: { id: string; name: string }[];
  currentUserName?: string;
  currentUserId?: string;
  initialSetId?: string;
}

export default function YtSortingView({
  initialGuests,
  initialSets = [],
  currentUserRole = 'agency_owner',
  editorsList,
  currentUserName,
  currentUserId,
  initialSetId,
}: YtSortingViewProps) {
  const router = useRouter();
  const {
    guests,
    sets,
    selectedSetId,
    handleSelectSet,
    activeTab,
    handleTabChange,
    searchQuery,
    setSearchQuery,
    potentialFilter,
    setPotentialFilter,
    tierFilter,
    setTierFilter,
    selectedIds,
    setSelectedIds,
    currentPage,
    setCurrentPage,
    totalPages,
    pageSize,
    filteredGuests,
    paginatedGuests,
    nextSetNumber,
    loadingOperation,
    setLoadingOperation,
    toast,
    dismissToast,
    showToast,
    confirmModalConfig,
    setConfirmModalConfig,
    duplicateModalConfig,
    setDuplicateModalConfig,
    showAlert,
    handleCreateSet,
    handleUpdateSet,
    handleDeleteSet,
    handleAddLead,
    handleUpdateField,
    handleDelete,
    handleBulkDelete,
    handleSelectAll,
    handleClearSelection,
    handleSelectOne,
    isAllFilteredSelected,
    isSomeFilteredSelected,
    importLeadsFromFile,
    handleExportExcel,
    handleExportCSV,
    metrics,
    subCountSort,
    handleToggleSubCountSort,
    canManageLeads,
    canEditLead,
    isReadOnlyEditorTable,
    isOwnerOfSelectedSet,
  } = usePipelineData({
    initialGuests,
    initialSets,
    currentUserRole,
    pipelineType: 'yt_sorting',
    currentUserName,
    currentUserId,
    initialSetId,
  });

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isCreateSetModalOpen, setIsCreateSetModalOpen] = useState(false);
  const [isMoveToLeadsModalOpen, setIsMoveToLeadsModalOpen] = useState(false);
  const [isSetDetailsModalOpen, setIsSetDetailsModalOpen] = useState(false);
  const [editingNotesLead, setEditingNotesLead] = useState<Guest | null>(null);
  const [editingLead, setEditingLead] = useState<Guest | null>(null);

  // Auto-open new set modal if navigated from Sidebar "New Set" button
  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    if (new URLSearchParams(window.location.search).get('action') !== 'new-set') return;
    const timer = setTimeout(() => {
      setIsCreateSetModalOpen(true);
      const params = new URLSearchParams(window.location.search);
      params.delete('action');
      const remainingQuery = params.toString() ? `?${params.toString()}` : '';
      window.history.replaceState({}, '', `${window.location.pathname}${remainingQuery}`);
    }, 0);
    return () => clearTimeout(timer);
  }, []);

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

  const handleOpenMoveToLeads = () => {
    // If rows are selected, copy those selected rows. Otherwise, copy all rows matching the current view/tab.
    const targetLeads = selectedIds.length > 0
      ? guests.filter((g) => selectedIds.includes(g.id))
      : filteredGuests;

    if (targetLeads.length === 0) {
      showToast('No leads available in the current view to copy.', 'info');
      return;
    }

    setIsMoveToLeadsModalOpen(true);
  };

  const handleConfirmMoveToLeads = async (
    setName: string,
    creatorNameInput?: string
  ) => {
    const targetLeads = selectedIds.length > 0
      ? guests.filter((g) => selectedIds.includes(g.id))
      : filteredGuests;

    if (targetLeads.length === 0) {
      showToast('No leads selected or found to copy.', 'info');
      setIsMoveToLeadsModalOpen(false);
      return;
    }

    setLoadingOperation({
      type: 'create_set',
      message: 'Copying leads to Lead Pipeline...',
    });
    try {
      // 1. Create a new set in the Lead Pipeline (pipelineType: 'lead')
      const setRes = await createLeadSetAction(
        setName.trim(),
        creatorNameInput || currentUserName,
        undefined,
        'lead'
      );

      if (!setRes.success || !setRes.data) {
        throw new Error(setRes.error || 'Failed to create new Set in Lead Pipeline');
      }

      const newSet = setRes.data;

      // 2. Prepare cloned leads for the Lead Pipeline
      // Strip out existing ID and attach to new Set while preserving qualification & details
      const clonedLeads: Partial<Guest>[] = targetLeads.map((g) => ({
        name: g.name,
        company: g.company,
        website: g.website,
        youtube: g.youtube,
        linkedin: g.linkedin,
        email: g.email,
        episode: g.episode,
        episode_link: g.episode_link,
        confidence: g.confidence,
        icp_tier: g.icp_tier,
        outreach_channel: g.outreach_channel,
        role: g.role,
        status: 'new',
        touches: [],
        notes: g.notes,
        pipeline_type: 'lead',
        potential: g.potential,
        yt_classification: g.yt_classification,
        raw_data: g.raw_data,
      }));

      // 3. Bulk insert newly cloned leads into the Lead Pipeline
      const importRes = await bulkImportGuestsAction(
        clonedLeads,
        {
          setId: newSet.id,
          setName: newSet.set_name,
          setNumber: newSet.set_number,
        },
        'lead'
      );

      if (!importRes.success) {
        throw new Error(importRes.error || 'Failed to copy leads to Lead Pipeline');
      }

      // 4. Keep YT sorting leads intact in local state, simply clear row selection
      handleClearSelection();
      setIsMoveToLeadsModalOpen(false);

      showToast(`Successfully moved ${targetLeads.length} lead${targetLeads.length === 1 ? '' : 's'} to "${newSet.set_name}"!`, 'success');

      // 5. Open the Set Library page highlighting the newly made set
      router.push(`/pipeline/sets?highlight=${newSet.id}`);
    } catch (err: unknown) {
      console.error('Error copying leads to Lead Pipeline:', err);
      showAlert('Copy Failed', (err as Error)?.message || 'Could not copy leads to Lead Pipeline.');
    } finally {
      setLoadingOperation(null);
    }
  };

  return (
    <div className="space-y-4 w-full min-w-0 relative">
      {/* Centered Loading Overlay (Full-screen blocking, no click-through) */}
      {loadingOperation && (
        <div className="fixed inset-0 top-0 left-0 w-screen h-screen z-[99999] flex items-center justify-center bg-black/20 backdrop-blur-[2px] pointer-events-auto select-none">
          <div className="ui-card flex items-center gap-3 px-4 py-3" role="status"><div className="amp-cube-wrap" aria-hidden><div className="amp-cube"><span /><span /><span /><span /><span /><span /></div><i /></div><span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-secondary)' }}>Working on it…</span></div>
        </div>
      )}

      {/* Action Toolbar */}
      <PipelineToolbar
        selectedIds={selectedIds}
        totalLeadsCount={guests.length}
        sets={sets}
        selectedSetId={selectedSetId}
        canManageLeads={canManageLeads}
        canDeleteSet={isOwnerOfSelectedSet}
        isYtSorting={true}
        onSelectSet={handleSelectSet}
        onBulkDelete={handleBulkDelete}
        onClearSelection={handleClearSelection}
        onCreateSetOpen={() => setIsCreateSetModalOpen(true)}
        onSetDetailsOpen={() => setIsSetDetailsModalOpen(true)}
        onDeleteSet={handleDeleteSet}
        onExportExcel={() => handleExportExcel(activeSetName)}
        onExportCSV={() => handleExportCSV(activeSetName)}
        onAddSingleLead={() => setIsAddModalOpen(true)}
        onBulkImportFile={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            importLeadsFromFile(file);
          }
          e.target.value = '';
        }}
      />

      {/* Filter Bar */}
      <PipelineFilterBar
        isYtSorting={true}
        isEditorView={false}
        activeTab={activeTab}
        onTabChange={handleTabChange}
        allGuests={guests}
        selectedSetId={selectedSetId}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        statusFilter="all"
        onStatusChange={() => {}}
        activeStatuses={[]}
        potentialFilter={potentialFilter}
        onPotentialChange={setPotentialFilter}
        tierFilter={tierFilter}
        onTierChange={setTierFilter}
        currentPage={currentPage}
        totalPages={totalPages}
        onPrevPage={() => setCurrentPage((p) => Math.max(1, p - 1))}
        onNextPage={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
        onMoveToLeads={handleOpenMoveToLeads}
      />

      {/* Table: Shows ONLY Company, Socials, Potential, Notes, Actions */}
      <PipelineTable
        isYtSorting={true}
        isEditorView={false}
        isReadOnlyEditorTable={isReadOnlyEditorTable}
        canManageLeads={canManageLeads}
        canEditLead={canEditLead}
        paginatedGuests={paginatedGuests}
        selectedIds={selectedIds}
        isAllFilteredSelected={isAllFilteredSelected}
        isSomeFilteredSelected={isSomeFilteredSelected}
        activeStatuses={[]}
        onSelectAll={handleSelectAll}
        selectMenu={{
          pageIds: paginatedGuests.map((g) => g.id),
          allIds: filteredGuests.map((g) => g.id),
          onChange: setSelectedIds,
          noun: 'leads',
        }}
        onSelectOne={handleSelectOne}
        onUpdateField={handleUpdateField}
        onDeleteLead={handleDelete}
        onEditEmails={() => {}}
        onEditNotes={setEditingNotesLead}
        onEditLinks={() => {}}
        onEditLead={setEditingLead}
        totalFilteredCount={paginatedGuests.length}
        totalSetCount={metrics.total}
        currentPage={currentPage}
        pageSize={pageSize}
        subCountSort={subCountSort}
        onToggleSubCountSort={handleToggleSubCountSort}
      />

      {/* Add Lead Modal */}
      <AddLeadModal
        isOpen={isAddModalOpen}
        sets={sets}
        activeSetId={selectedSetId}
        isYtSorting={true}
        onClose={() => setIsAddModalOpen(false)}
        onSubmit={handleAddLead}
      />

      {/* Edit Lead Modal */}
      {editingLead && (
        <EditLeadModal
          isOpen={!!editingLead}
          lead={editingLead}
          sets={sets}
          isYtSorting={true}
          onClose={() => setEditingLead(null)}
          onSave={async (leadId, fields) => {
            for (const [key, value] of Object.entries(fields)) {
              await handleUpdateField(leadId, key as keyof Guest, value);
            }
            setEditingLead(null);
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

      {/* Copy to Leads - New Set Modal */}
      <CreateSetModal
        isOpen={isMoveToLeadsModalOpen}
        nextSetNumber={nextSetNumber}
        creatorName={currentUserName}
        title="Copy to Lead Pipeline"
        subtitle={`Create a new Set with a copy of ${
          selectedIds.length > 0
            ? `${selectedIds.length} selected lead${selectedIds.length === 1 ? '' : 's'}`
            : `${filteredGuests.length} lead${filteredGuests.length === 1 ? '' : 's'} from current view`
        }`}
        hideFileUpload={true}
        submitLabel="Copy to Leads"
        onClose={() => setIsMoveToLeadsModalOpen(false)}
        onSubmit={handleConfirmMoveToLeads}
      />

      {/* Set Details Modal */}
      {selectedSetId !== 'all' && selectedSetId !== 'unassigned' && (
        <SetDetailsModal
          isOpen={isSetDetailsModalOpen}
          set={sets.find((s) => s.id === selectedSetId) || null}
          leadCount={guests.filter((g) => g.set_id === selectedSetId).length}
          currentUserId={currentUserId}
          currentUserName={currentUserName}
          currentUserRole={currentUserRole}
          usersList={editorsList}
          onClose={() => setIsSetDetailsModalOpen(false)}
          onUpdate={handleUpdateSet}
          onDelete={handleDeleteSet}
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
          readOnly={!canManageLeads || (editingNotesLead ? !canEditLead(editingNotesLead) : false)}
          onClose={() => setEditingNotesLead(null)}
          onSave={async (newNotes) => {
            if (editingNotesLead) {
              await handleUpdateField(editingNotesLead.id, 'notes', newNotes);
            }
          }}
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
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-3.5 py-2.5 rounded-[var(--radius-lg)] border shadow-xl transition-all duration-300 ${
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
            boxShadow: 'var(--shadow-lg)',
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
