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
const ClassifyProgressModal = dynamic(() => import('@/components/pipeline/ClassifyProgressModal'), { ssr: false });
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faXmark, faEnvelope } from '@fortawesome/free-solid-svg-icons';
import type { ClassifyProgressItem } from '@/components/pipeline/ClassifyProgressModal';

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
    setGuests,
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
  const [editingMailBodyLead, setEditingMailBodyLead] = useState<Guest | null>(null);
  const [editingLead, setEditingLead] = useState<Guest | null>(null);

  // Auto-open new set modal if navigated from Sidebar "New Set" button
  React.useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('action') === 'new-set') {
        setIsCreateSetModalOpen(true);
        params.delete('action');
        const remainingQuery = params.toString() ? `?${params.toString()}` : '';
        window.history.replaceState({}, '', `${window.location.pathname}${remainingQuery}`);
      }
    }
  }, []);

  // AI Classification Progress Modal State
  const [isClassifyModalOpen, setIsClassifyModalOpen] = useState(false);
  const [isClassifying, setIsClassifying] = useState(false);
  const [classifyItems, setClassifyItems] = useState<ClassifyProgressItem[]>([]);
  const [classifyStats, setClassifyStats] = useState({ tierA: 0, tierB: 0, tierC: 0, failed: 0 });
  const [classifyCompletedCount, setClassifyCompletedCount] = useState(0);
  const cancelClassifyRef = React.useRef(false);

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

  const handleClassifyChannels = async () => {
    // Determine target lead scope based on priority rules:
    // Rule 1 (Feature 2 - highest priority): If rows are selected, classify only selected rows.
    // Rule 2 (Feature 3): If on a specific filter tab (Tier A, Tier B, Tier C, Unclassified), classify only that filtered set.
    // Rule 3 (Feature 1): If on Masterlist ('all'), classify ONLY unclassified rows.
    let targetGuests: Guest[] = [];

    if (selectedIds.length > 0) {
      // Feature 2: Only classify selected rows
      targetGuests = guests.filter((g) => selectedIds.includes(g.id));
    } else {
      // Base set scope (current active set)
      const setScoped =
        selectedSetId === 'all'
          ? guests
          : selectedSetId === 'unassigned'
            ? guests.filter((g) => !g.set_id)
            : guests.filter((g) => g.set_id === selectedSetId);

      if (tierFilter === 'all') {
        // Feature 1: Masterlist view -> only classify unclassified rows
        targetGuests = setScoped.filter((g) => !g.yt_classification?.tier);
      } else if (tierFilter === 'unclassified') {
        // Feature 3: Unclassified tab -> only unclassified rows
        targetGuests = setScoped.filter((g) => !g.yt_classification?.tier);
      } else {
        // Feature 3: Filtered tab (Tier A, B, C) -> only rows matching that tier
        targetGuests = setScoped.filter((g) => g.yt_classification?.tier === tierFilter);
      }
    }

    const eligible = targetGuests.filter((g) => g.youtube && g.youtube.trim().length > 0);

    if (eligible.length === 0) {
      if (selectedIds.length === 0 && tierFilter === 'all') {
        showAlert('All Channels Classified', 'All YouTube channels in this list are already classified. To reclassify specific rows, select them with checkboxes.');
      } else {
        showAlert('No YouTube Channels', 'No matching YouTube channels found in the active view/selection to classify.');
      }
      return;
    }

    // Initialize progressive items for modal tracking
    const initialItems: ClassifyProgressItem[] = eligible.map((g) => ({
      guestId: g.id,
      company: g.company || 'Unnamed Channel',
      youtubeUrl: g.youtube || '',
      status: 'pending',
    }));

    setClassifyItems(initialItems);
    setClassifyStats({ tierA: 0, tierB: 0, tierC: 0, failed: 0 });
    setClassifyCompletedCount(0);
    setIsClassifying(true);
    setIsClassifyModalOpen(true);
    cancelClassifyRef.current = false;

    const { classifySingleChannelAction } = await import('@/actions/ytClassifier');

    let runningTierA = 0;
    let runningTierB = 0;
    let runningTierC = 0;
    let runningFailed = 0;
    let completed = 0;

    for (const item of eligible) {
      if (cancelClassifyRef.current) {
        break;
      }

      // Mark current item as processing
      setClassifyItems((prev) =>
        prev.map((it) =>
          it.guestId === item.id
            ? { ...it, status: 'processing', stepDetail: 'Fetching channel details & video signals...' }
            : it
        )
      );

      try {
        const res = await classifySingleChannelAction(item.id, item.youtube || '', false);

        if (res.success && res.data) {
          const classification = res.data;
          if (classification.tier === 'A') runningTierA++;
          else if (classification.tier === 'B') runningTierB++;
          else if (classification.tier === 'C') runningTierC++;
          else runningFailed++;

          // Update local table row state immediately: only yt_classification, preserve potential and notes
          setGuests((prev) =>
            prev.map((g) =>
              g.id === item.id
                ? {
                    ...g,
                    yt_classification: classification,
                  }
                : g
            )
          );

          setClassifyItems((prev) =>
            prev.map((it) =>
              it.guestId === item.id
                ? {
                    ...it,
                    status: 'success',
                    tier: classification.tier || 'Other',
                    verdict: classification.verdict,
                  }
                : it
            )
          );
        } else {
          runningFailed++;
          setClassifyItems((prev) =>
            prev.map((it) =>
              it.guestId === item.id
                ? {
                    ...it,
                    status: 'error',
                    error: res.error || 'Failed to classify',
                  }
                : it
            )
          );
        }
      } catch (err: unknown) {
        runningFailed++;
        setClassifyItems((prev) =>
          prev.map((it) =>
            it.guestId === item.id
              ? {
                  ...it,
                  status: 'error',
                  error: (err as Error)?.message || 'Error occurred',
                }
              : it
          )
        );
      }

      completed++;
      setClassifyCompletedCount(completed);
      setClassifyStats({
        tierA: runningTierA,
        tierB: runningTierB,
        tierC: runningTierC,
        failed: runningFailed,
      });
    }

    setIsClassifying(false);
  };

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

      showToast(`Successfully copied ${targetLeads.length} lead${targetLeads.length === 1 ? '' : 's'} to "${newSet.set_name}" in Lead Pipeline!`, 'success');

      // 5. Redirect to Lead Pipeline page with the new set selected
      router.push(`/pipeline?set=${newSet.id}`);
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
          <div
            className="w-9 h-9 rounded-full border-[2.5px] border-t-transparent animate-spin"
            style={{
              borderColor: 'rgba(255, 255, 255, 0.25)',
              borderTopColor: 'var(--color-primary)',
            }}
          />
        </div>
      )}

      {/* AI Classification Live Progress Modal */}
      <ClassifyProgressModal
        isOpen={isClassifyModalOpen}
        total={classifyItems.length}
        completed={classifyCompletedCount}
        items={classifyItems}
        stats={classifyStats}
        isProcessing={isClassifying}
        onCancel={() => {
          cancelClassifyRef.current = true;
          setIsClassifying(false);
        }}
        onClose={() => setIsClassifyModalOpen(false)}
      />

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
        onClassifyChannels={canManageLeads ? handleClassifyChannels : undefined}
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
        icpFilter="all"
        onIcpChange={() => {}}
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
        onSelectOne={handleSelectOne}
        onUpdateField={handleUpdateField}
        onDeleteLead={handleDelete}
        onEditEmails={() => {}}
        onEditNotes={setEditingNotesLead}
        onEditMailBody={setEditingMailBodyLead}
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
          readOnly={!canManageLeads || (editingNotesLead ? !canEditLead(editingNotesLead) : false)}
          onClose={() => setEditingNotesLead(null)}
          onSave={async (newNotes) => {
            if (editingNotesLead) {
              await handleUpdateField(editingNotesLead.id, 'notes', newNotes);
            }
          }}
        />
      )}

      {/* Mail Body Modal */}
      {editingMailBodyLead && (
        <LeadNotesModal
          isOpen={!!editingMailBodyLead}
          leadName={editingMailBodyLead.name}
          leadCompany={editingMailBodyLead.company}
          title="Mail Body"
          fieldLabel="Mail Body Content"
          placeholder="Draft email copy, personalized hooks, talking points, or outreach message..."
          icon={faEnvelope}
          initialNotes={editingMailBodyLead.mail_body || ''}
          readOnly={!canManageLeads || (editingMailBodyLead ? !canEditLead(editingMailBodyLead) : false)}
          onClose={() => setEditingMailBodyLead(null)}
          onSave={async (newMailBody) => {
            if (editingMailBodyLead) {
              await handleUpdateField(editingMailBodyLead.id, 'mail_body', newMailBody);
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
            <FontAwesomeIcon icon={faXmark} className="w-3 h-3" />
          </button>
        </div>
      )}
    </div>
  );
}
