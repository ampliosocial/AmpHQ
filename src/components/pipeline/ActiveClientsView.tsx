'use client';

import React, { useMemo } from 'react';
import { Guest, LeadSet, UserRole } from '@/types/crm';
import { usePipelineData } from '@/hooks/usePipelineData';
import { ClientLeadsTableRow } from './rows/ClientLeadsTableRow';
import PipelineToolbar from '@/components/pipeline/PipelineToolbar';
import dynamic from 'next/dynamic';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faMagnifyingGlass,
  faChevronLeft,
  faChevronRight,
  faXmark,
  faUserCheck,
} from '@fortawesome/free-solid-svg-icons';

const AddClientLeadModal = dynamic(() => import('@/components/pipeline/AddClientLeadModal'), { ssr: false });
const EditClientLeadModal = dynamic(() => import('@/components/pipeline/EditClientLeadModal'), { ssr: false });
const ClientUserCredentialsModal = dynamic(() => import('@/components/pipeline/ClientUserCredentialsModal'), { ssr: false });
const ConfirmModal = dynamic(() => import('@/components/common/ConfirmModal'), { ssr: false });
const DuplicateConfirmModal = dynamic(() => import('@/components/pipeline/DuplicateConfirmModal'), { ssr: false });

interface ActiveClientsViewProps {
  initialGuests: Guest[];
  initialSets?: LeadSet[];
  currentUserRole?: UserRole;
  editorsList?: { id: string; name: string }[];
  currentUserName?: string;
  currentUserId?: string;
  initialSetId?: string;
}

export default function ActiveClientsView({
  initialGuests,
  initialSets = [],
  currentUserRole = 'agency_owner',
  currentUserName,
  currentUserId,
  initialSetId,
}: ActiveClientsViewProps) {
  // Only consider leads that are currently active clients
  const activeClientGuests = useMemo(() => {
    return initialGuests.filter((g) => {
      const st = (g.client_status || '').toLowerCase();
      // If client_status is explicitly set, only include 'active'
      if (st) {
        return st === 'active';
      }
      // Fallback: if status is converted and client_status is not paused/churned/etc.
      return g.status === 'converted';
    });
  }, [initialGuests]);

  const {
    guests,
    sets,
    selectedSetId,
    handleSelectSet,
    searchQuery,
    setSearchQuery,
    selectedIds,
    currentPage,
    setCurrentPage,
    totalPages,
    pageSize,
    paginatedGuests,
    filteredGuests,
    loadingOperation,
    toast,
    dismissToast,
    confirmModalConfig,
    setConfirmModalConfig,
    duplicateModalConfig,
    setDuplicateModalConfig,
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
    canManageLeads,
  } = usePipelineData({
    initialGuests: activeClientGuests,
    initialSets,
    currentUserRole,
    isEditorPipeline: false,
    pipelineType: 'client_lead',
    currentUserName,
    currentUserId,
    initialSetId,
  });

  const [isAddModalOpen, setIsAddModalOpen] = React.useState(false);
  const [editingLead, setEditingLead] = React.useState<Guest | null>(null);
  const [credentialsLead, setCredentialsLead] = React.useState<Guest | null>(null);

  const activeSetName = 'Active Clients';

  return (
    <div className="space-y-4 w-full min-w-0 relative">
      {/* Centered Loading Overlay */}
      {loadingOperation && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/20 backdrop-blur-[2px] animate-in fade-in duration-150 pointer-events-auto select-none">
          <div
            className="w-9 h-9 rounded-full border-[2.5px] border-t-transparent animate-spin"
            style={{
              borderColor: 'rgba(255, 255, 255, 0.25)',
              borderTopColor: 'var(--color-primary)',
            }}
          />
        </div>
      )}

      {/* Action Toolbar without Set creation/dropdown for Client category */}
      <PipelineToolbar
        selectedIds={selectedIds}
        totalLeadsCount={guests.length}
        sets={sets}
        selectedSetId={selectedSetId}
        canManageLeads={canManageLeads}
        canDeleteSet={false}
        showSets={false}
        showBulkImport={false}
        onSelectSet={handleSelectSet}
        onBulkDelete={handleBulkDelete}
        onClearSelection={handleClearSelection}
        onCreateSetOpen={() => {}}
        onSetDetailsOpen={() => {}}
        onDeleteSet={() => {}}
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

      {/* Filter & Search Bar */}
      <div
        className="flex flex-col lg:flex-row lg:items-center justify-between gap-2 p-2 border rounded-[var(--radius-lg)]"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {/* Left Side: Active Status Badge & Count */}
        <div className="flex items-center gap-2 overflow-x-auto min-w-0 py-0.5 no-scrollbar">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[var(--radius-sm)] text-xs font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
              <FontAwesomeIcon icon={faUserCheck} className="w-3 h-3" />
              <span>Active Clients</span>
            </span>
            <span
              className="text-[10px] font-bold px-1.5 py-0.5 rounded-full"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              ({filteredGuests.length})
            </span>
          </div>
        </div>

        {/* Right Side: Quick Search & Compact Pagination */}
        <div className="flex items-center gap-1.5 flex-nowrap overflow-x-auto min-w-0 justify-end">
          {/* Quick Search */}
          <div
            className="h-7 flex items-center px-2 border rounded-[var(--radius-sm)] flex-shrink-0"
            style={{
              backgroundColor: 'var(--bg-app)',
              borderColor: 'var(--border-subtle)',
              width: 'clamp(120px, 10vw, 160px)',
            }}
          >
            <FontAwesomeIcon
              icon={faMagnifyingGlass}
              className="w-2.5 h-2.5 mr-1 flex-none"
              style={{ color: 'var(--text-muted)' }}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search clients..."
              className="bg-transparent text-[11px] focus:outline-none w-full text-[var(--text-primary)]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)] ml-1"
              >
                <FontAwesomeIcon icon={faXmark} className="w-2.5 h-2.5" />
              </button>
            )}
          </div>

          {/* Pagination Controls */}
          <div
            className="h-7 flex items-center gap-0.5 border rounded-[var(--radius-sm)] px-1 flex-shrink-0"
            style={{
              backgroundColor: 'var(--bg-app)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="h-5 w-5 flex items-center justify-center rounded text-[10px] disabled:opacity-30 disabled:cursor-not-allowed hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
              style={{ color: 'var(--text-secondary)' }}
              title="Previous page"
            >
              <FontAwesomeIcon icon={faChevronLeft} className="w-2 h-2" />
            </button>
            <span className="text-[10px] font-bold px-0.5 whitespace-nowrap" style={{ color: 'var(--text-primary)' }}>
              {currentPage}/{totalPages || 1}
            </span>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="h-5 w-5 flex items-center justify-center rounded text-[10px] disabled:opacity-30 disabled:cursor-not-allowed hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
              style={{ color: 'var(--text-secondary)' }}
              title="Next page"
            >
              <FontAwesomeIcon icon={faChevronRight} className="w-2 h-2" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Active Clients Table matching Client Leads Table columns */}
      <div
        className="border rounded-[var(--medium-BorderRadius)] overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="w-full overflow-x-auto">
          <table
            className="antiTable pipeline-grid-table"
          >
            <thead>
              <tr
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                {/* 1. Selection Checkbox */}
                <th className="w-8 sm:w-10 text-center align-middle">
                  <div className="flex items-center justify-center">
                    <input
                      type="checkbox"
                      checked={isAllFilteredSelected}
                      ref={(el) => {
                        if (el) el.indeterminate = isSomeFilteredSelected;
                      }}
                      onChange={handleSelectAll}
                      className="custom-checkbox"
                      title={isAllFilteredSelected ? 'Deselect all visible' : 'Select all visible'}
                    />
                  </div>
                </th>

                {/* 2. Number (#) */}
                <th className="font-caps-medium-12 w-[45px] min-w-[45px] text-center" style={{ color: 'var(--text-secondary)' }}>
                  #
                </th>

                {/* 3. Company */}
                <th className="font-caps-medium-12 min-w-[140px]" style={{ color: 'var(--text-secondary)' }}>
                  Company
                </th>

                {/* 4. Client */}
                <th className="font-caps-medium-12 min-w-[130px]" style={{ color: 'var(--text-secondary)' }}>
                  Client
                </th>

                {/* 5. Email */}
                <th className="font-caps-medium-12 min-w-[140px]" style={{ color: 'var(--text-secondary)' }}>
                  Email
                </th>

                {/* 6. POC */}
                <th className="font-caps-medium-12 min-w-[120px]" style={{ color: 'var(--text-secondary)' }}>
                  POC
                </th>

                {/* 7. Services */}
                <th className="font-caps-medium-12 min-w-[195px]" style={{ color: 'var(--text-secondary)' }}>
                  Services
                </th>

                {/* 8. Package Amount */}
                <th className="font-caps-medium-12 min-w-[120px]" style={{ color: 'var(--text-secondary)' }}>
                  Package Amount
                </th>

                {/* 9. Status */}
                <th className="font-caps-medium-12 min-w-[130px]" style={{ color: 'var(--text-secondary)' }}>
                  Status
                </th>

                {/* 10. Created at */}
                <th className="font-caps-medium-12 min-w-[100px]" style={{ color: 'var(--text-secondary)' }}>
                  Created at
                </th>

                {/* 11. Actions */}
                <th className="font-caps-medium-12 text-right w-[140px] min-w-[140px]" style={{ color: 'var(--text-secondary)' }}>
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {paginatedGuests.length === 0 ? (
                <tr>
                  <td colSpan={11} className="p-8 text-center" style={{ color: 'var(--text-muted)' }}>
                    No active clients found.
                  </td>
                </tr>
              ) : (
                paginatedGuests.map((guest, index) => {
                  const isSelected = selectedIds.includes(guest.id);
                  const rowIndex = (currentPage - 1) * pageSize + index + 1;
                  return (
                    <ClientLeadsTableRow
                      key={guest.id}
                      guest={guest}
                      rowIndex={rowIndex}
                      isSelected={isSelected}
                      canManageLeads={canManageLeads}
                      onSelectOne={handleSelectOne}
                      onUpdateField={handleUpdateField}
                      onDeleteLead={handleDelete}
                      onEditLead={(lead) => setEditingLead(lead)}
                      onManageCredentials={(lead) => setCredentialsLead(lead)}
                      showSocials={false}
                      columnOrder="email_first"
                    />
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Client Lead Modal */}
      <AddClientLeadModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSubmit={async (clientData) => {
          await handleAddLead(clientData);
        }}
      />

      {/* Edit Client Lead Modal */}
      <EditClientLeadModal
        isOpen={!!editingLead}
        guest={editingLead}
        onClose={() => setEditingLead(null)}
        onSave={async (guestId, updatedData) => {
          for (const [field, val] of Object.entries(updatedData)) {
            await handleUpdateField(guestId, field as keyof Guest, val);
          }
        }}
      />

      {/* Client User Credentials Modal */}
      {credentialsLead && (
        <ClientUserCredentialsModal
          isOpen={!!credentialsLead}
          guest={credentialsLead}
          companyName={credentialsLead.company || credentialsLead.name || ''}
          onClose={() => setCredentialsLead(null)}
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

      {/* Toast Notifications */}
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
            <FontAwesomeIcon icon={faXmark} className="w-3 h-3" />
          </button>
        </div>
      )}
    </div>
  );
}
