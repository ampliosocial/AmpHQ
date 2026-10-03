'use client';

import React, { useState, useMemo } from 'react';
import { Guest, LeadSet, UserRole } from '@/types/crm';
import { usePipelineData } from '@/hooks/usePipelineData';
import dynamic from 'next/dynamic';
import PipelineToolbar from '@/components/pipeline/PipelineToolbar';
import PipelineFilterBar from '@/components/pipeline/PipelineFilterBar';
import PipelineTable from '@/components/pipeline/PipelineTable';

const AddLeadModal = dynamic(() => import('@/components/pipeline/AddLeadModal'), { ssr: false });
const CreateSetModal = dynamic(() => import('@/components/pipeline/CreateSetModal'), { ssr: false });
const SetDetailsModal = dynamic(() => import('@/components/pipeline/SetDetailsModal'), { ssr: false });
const LeadNotesModal = dynamic(() => import('@/components/pipeline/LeadNotesModal'), { ssr: false });
const ConfirmModal = dynamic(() => import('@/components/common/ConfirmModal'), { ssr: false });
const DuplicateConfirmModal = dynamic(() => import('@/components/pipeline/DuplicateConfirmModal'), { ssr: false });
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faXmark } from '@fortawesome/free-solid-svg-icons';

interface YtSortingViewProps {
  initialGuests: Guest[];
  initialSets?: LeadSet[];
  currentUserRole?: UserRole;
  editorsList?: { id: string; name: string }[];
  currentUserName?: string;
  currentUserId?: string;
}

export default function YtSortingView({
  initialGuests,
  initialSets = [],
  currentUserRole = 'agency_owner',
  currentUserName,
  currentUserId,
}: YtSortingViewProps) {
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
    selectedIds,
    currentPage,
    setCurrentPage,
    totalPages,
    paginatedGuests,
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
    handleSelectAll,
    handleClearSelection,
    handleSelectOne,
    isAllFilteredSelected,
    isSomeFilteredSelected,
    importLeadsFromFile,
    handleExportExcel,
    handleExportCSV,
    metrics,
    canManageLeads,
    canEditGuest,
    isCurrentSetOwner,
    selectedSetCreator,
  } = usePipelineData({
    initialGuests,
    initialSets,
    currentUserRole,
    pipelineType: 'yt_sorting',
    currentUserName,
    currentUserId,
  });

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isCreateSetModalOpen, setIsCreateSetModalOpen] = useState(false);
  const [isSetDetailsModalOpen, setIsSetDetailsModalOpen] = useState(false);
  const [editingNotesLead, setEditingNotesLead] = useState<Guest | null>(null);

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

  return (
    <div className="space-y-4 w-full min-w-0 relative">
      {/* Centered Loading Overlay */}
      {loadingOperation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20 backdrop-blur-[2px] animate-in fade-in duration-150 pointer-events-none">
          <div
            className="p-4 rounded-full border shadow-2xl flex items-center justify-center animate-in zoom-in-95 duration-150"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              boxShadow: '0 12px 36px -4px rgba(0, 0, 0, 0.3)',
            }}
          >
            <div
              className="w-9 h-9 rounded-full border-[3px] border-t-transparent animate-spin"
              style={{
                borderColor: 'var(--border-subtle)',
                borderTopColor: 'var(--color-primary)',
              }}
            />
          </div>
        </div>
      )}

      {/* Action Toolbar */}
      <PipelineToolbar
        selectedIds={selectedIds}
        totalLeadsCount={guests.length}
        sets={sets}
        selectedSetId={selectedSetId}
        canManageLeads={canManageLeads}
        isCurrentSetOwner={isCurrentSetOwner}
        selectedSetCreator={selectedSetCreator}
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
        icpFilter="all"
        onIcpChange={() => {}}
        potentialFilter={potentialFilter}
        onPotentialChange={setPotentialFilter}
        currentPage={currentPage}
        totalPages={totalPages}
        onPrevPage={() => setCurrentPage((p) => Math.max(1, p - 1))}
        onNextPage={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
      />

      {/* Table: Shows ONLY Company, Socials, Potential, Notes, Actions */}
      <PipelineTable
        isYtSorting={true}
        isEditorView={false}
        isReadOnlyEditorTable={false}
        canManageLeads={canManageLeads}
        canEditGuest={canEditGuest}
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
        onEditLinks={() => {}}
        totalFilteredCount={paginatedGuests.length}
        totalSetCount={metrics.total}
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

      {/* Create Set Modal */}
      <CreateSetModal
        isOpen={isCreateSetModalOpen}
        nextSetNumber={nextSetNumber}
        onClose={() => setIsCreateSetModalOpen(false)}
        onSubmit={handleCreateSet}
      />

      {/* Set Details Modal */}
      {selectedSetId !== 'all' && selectedSetId !== 'unassigned' && (
        <SetDetailsModal
          isOpen={isSetDetailsModalOpen}
          set={sets.find((s) => s.id === selectedSetId) || null}
          leadCount={guests.filter((g) => g.set_id === selectedSetId).length}
          isOwner={isCurrentSetOwner}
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
          readOnly={!canEditGuest(editingNotesLead)}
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
        totalParsed={duplicateModalConfig.totalParsed}
        onConfirmYes={duplicateModalConfig.onConfirmYes}
        onConfirmNo={duplicateModalConfig.onConfirmNo}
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
