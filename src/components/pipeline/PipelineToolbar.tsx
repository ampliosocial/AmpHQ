'use client';

import React, { useRef, useState, useEffect } from 'react';
import { LeadSet } from '@/types/crm';
import CustomDropdown from './CustomDropdown';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faTrashCan,
  faXmark,
  faFolderPlus,
  faGear,
  faFileExcel,
  faFileCsv,
  faPlus,
  faArrowDown,
  faLock,
} from '@fortawesome/free-solid-svg-icons';

interface PipelineToolbarProps {
  selectedIds: string[];
  totalLeadsCount: number;
  sets: LeadSet[];
  selectedSetId: string;
  canManageLeads: boolean;
  isCurrentSetOwner?: boolean;
  selectedSetCreator?: string;
  onSelectSet: (setId: string) => void;
  onBulkDelete: () => void;
  onClearSelection: () => void;
  onCreateSetOpen: () => void;
  onSetDetailsOpen: () => void;
  onDeleteSet: (setId: string) => void;
  onExportExcel: () => void;
  onExportCSV: () => void;
  onAddSingleLead: () => void;
  onBulkImportFile: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

export default function PipelineToolbar({
  selectedIds,
  totalLeadsCount,
  sets,
  selectedSetId,
  canManageLeads,
  isCurrentSetOwner = true,
  selectedSetCreator = '',
  onSelectSet,
  onBulkDelete,
  onClearSelection,
  onCreateSetOpen,
  onSetDetailsOpen,
  onDeleteSet,
  onExportExcel,
  onExportCSV,
  onAddSingleLead,
  onBulkImportFile,
}: PipelineToolbarProps) {
  const [isExportDropdownOpen, setIsExportDropdownOpen] = useState(false);
  const [isAddLeadDropdownOpen, setIsAddLeadDropdownOpen] = useState(false);
  const exportDropdownRef = useRef<HTMLDivElement>(null);
  const addLeadDropdownRef = useRef<HTMLDivElement>(null);
  const bulkImportInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (addLeadDropdownRef.current && !addLeadDropdownRef.current.contains(e.target as Node)) {
        setIsAddLeadDropdownOpen(false);
      }
      if (exportDropdownRef.current && !exportDropdownRef.current.contains(e.target as Node)) {
        setIsExportDropdownOpen(false);
      }
    };
    if (isAddLeadDropdownOpen || isExportDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isAddLeadDropdownOpen, isExportDropdownOpen]);

  return (
    <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2">
      <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
        {/* Bulk Batch Actions (Visible when leads are selected - Delete only) */}
        {selectedIds.length > 0 && (
          <div
            className="flex items-center gap-2 p-1 px-2 border rounded-[var(--radius-md)] bg-[var(--color-primary-subtle)] animate-in fade-in"
            style={{ borderColor: 'var(--color-primary)' }}
          >
            <span className="text-[11px] font-bold" style={{ color: 'var(--color-primary)' }}>
              {selectedIds.length} Selected:
            </span>

            {/* Bulk Delete Button */}
            {canManageLeads && (
              <button
                type="button"
                onClick={onBulkDelete}
                className="flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer transition-colors"
                style={{
                  backgroundColor: 'rgba(239, 68, 68, 0.1)',
                  border: '1px solid rgba(239, 68, 68, 0.3)',
                  color: '#ef4444',
                }}
                title="Delete Selected Leads"
              >
                <FontAwesomeIcon icon={faTrashCan} className="w-3 h-3" />
                <span>Delete Selected</span>
              </button>
            )}

            {/* Deselect All Button */}
            <button
              type="button"
              onClick={onClearSelection}
              className="flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold cursor-pointer transition-colors hover:bg-[var(--bg-surface-hover)]"
              style={{
                border: '1px solid var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
              title="Deselect all"
            >
              <FontAwesomeIcon icon={faXmark} className="w-2.5 h-2.5" />
              <span>Deselect</span>
            </button>
          </div>
        )}

        {/* Set Selector Dropdown */}
        {canManageLeads && (
          <div className="flex items-center gap-1.5">
            <CustomDropdown
              value={selectedSetId}
              options={[
                { value: 'all', label: `All Sets (${totalLeadsCount})` },
                { value: 'unassigned', label: 'Unassigned Leads' },
                ...sets.map((s) => ({
                  value: s.id,
                  label: `${s.set_name}`,
                })),
              ]}
              onChange={(val) => onSelectSet(val)}
              width="clamp(120px, 10vw, 160px)"
            />

            <button
              type="button"
              onClick={onCreateSetOpen}
              className="flex items-center gap-1.5 px-2.5 py-1.5 border rounded-[var(--radius-md)] text-xs font-semibold cursor-pointer transition-colors hover:bg-[var(--bg-surface-hover)]"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
              title="Create New Set / Group"
            >
              <FontAwesomeIcon icon={faFolderPlus} className="w-3 h-3 text-[var(--text-secondary)]" />
              <span className="hidden sm:inline">New Set</span>
            </button>

            {/* Set Info & Edit Button */}
            {selectedSetId !== 'all' && selectedSetId !== 'unassigned' && (
              <button
                type="button"
                onClick={onSetDetailsOpen}
                className="flex items-center gap-1.5 px-2.5 py-1.5 border rounded-[var(--radius-md)] text-xs font-semibold cursor-pointer transition-colors hover:bg-[var(--bg-surface-hover)]"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
                title={isCurrentSetOwner ? 'View Set Details & Rename' : 'View Set Details (Read Only)'}
              >
                <FontAwesomeIcon icon={isCurrentSetOwner ? faGear : faLock} className="w-3 h-3 text-[var(--text-secondary)]" />
                <span className="hidden sm:inline">Set Info</span>
              </button>
            )}

            {/* Delete Set Button */}
            {selectedSetId !== 'all' && selectedSetId !== 'unassigned' && (
              <button
                type="button"
                onClick={() => onDeleteSet(selectedSetId)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 border rounded-[var(--radius-md)] text-xs font-semibold cursor-pointer transition-colors hover:bg-[var(--bg-surface-hover)]"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: isCurrentSetOwner ? 'var(--text-secondary)' : 'var(--text-muted)',
                }}
                title={isCurrentSetOwner ? 'Delete this Set' : 'Cannot delete set belonging to another user'}
              >
                <FontAwesomeIcon icon={faTrashCan} style={{ width: '12px', height: '12px' }} />
                <span className="hidden sm:inline">Delete Set</span>
              </button>
            )}

            {/* Read-Only Badge when viewing another user's set */}
            {selectedSetId !== 'all' && selectedSetId !== 'unassigned' && !isCurrentSetOwner && (
              <div
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-[var(--radius-md)] text-[11px] font-semibold border"
                style={{
                  backgroundColor: 'var(--bg-app)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-muted)',
                }}
                title={`Created by ${selectedSetCreator || 'another user'}. You can view the data, but cannot edit or delete.`}
              >
                <FontAwesomeIcon icon={faLock} className="w-2.5 h-2.5 text-amber-500" />
                <span className="hidden md:inline">View-Only</span>
                <span className="text-[10px] opacity-75">({selectedSetCreator || 'Other User'})</span>
              </div>
            )}
          </div>
        )}

        {/* Export Dropdown */}
        <div ref={exportDropdownRef} className="relative">
          <button
            type="button"
            onClick={() => setIsExportDropdownOpen((prev) => !prev)}
            className="flex items-center justify-center px-3 py-1.5 border rounded-[var(--radius-md)] text-xs font-semibold cursor-pointer transition-colors hover:bg-[var(--bg-surface-hover)]"
            style={{
              backgroundColor: selectedIds.length > 0 ? 'var(--color-primary-subtle)' : 'var(--bg-surface)',
              borderColor: selectedIds.length > 0 ? 'var(--color-primary)' : 'var(--border-subtle)',
              color: selectedIds.length > 0 ? 'var(--color-primary)' : 'var(--text-secondary)',
            }}
            title={selectedIds.length > 0 ? `Export ${selectedIds.length} selected leads` : 'Export Leads'}
          >
            <span>{selectedIds.length > 0 ? `Export (${selectedIds.length})` : 'Export'}</span>
          </button>

          {isExportDropdownOpen && (
            <div
              className="absolute right-0 top-full mt-1.5 w-44 rounded-[var(--radius-lg)] border p-1 z-50 animate-in fade-in zoom-in-95 duration-100"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                boxShadow: 'var(--shadow-xl)',
              }}
            >
              {selectedIds.length > 0 && (
                <div className="px-2.5 py-1 mb-1 text-[10px] font-bold uppercase tracking-wider text-[var(--color-primary)] border-b border-[var(--border-subtle)]">
                  {selectedIds.length} Selected
                </div>
              )}
              <button
                type="button"
                onClick={() => { onExportExcel(); setIsExportDropdownOpen(false); }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs font-semibold rounded-[var(--radius-md)] cursor-pointer transition-all hover:bg-[var(--bg-surface-hover)] text-left"
                style={{ color: 'var(--text-primary)' }}
              >
                <FontAwesomeIcon icon={faFileExcel} className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
                <span>Excel (.xlsx)</span>
              </button>

              <button
                type="button"
                onClick={() => { onExportCSV(); setIsExportDropdownOpen(false); }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs font-semibold rounded-[var(--radius-md)] cursor-pointer transition-all hover:bg-[var(--bg-surface-hover)] text-left"
                style={{ color: 'var(--text-primary)' }}
              >
                <FontAwesomeIcon icon={faFileCsv} className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 flex-shrink-0" />
                <span>CSV (.csv)</span>
              </button>
            </div>
          )}
        </div>

        {/* Add Lead — Split Dropdown (Only when set is owned by current user or in all/unassigned view) */}
        {canManageLeads && isCurrentSetOwner && (
          <div ref={addLeadDropdownRef} className="relative">
            <input
              ref={bulkImportInputRef}
              type="file"
              accept=".csv, .xlsx, .xls, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel"
              onChange={onBulkImportFile}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => setIsAddLeadDropdownOpen((prev) => !prev)}
              className="flex items-center justify-center px-3.5 py-1.5 rounded-[var(--radius-md)] text-xs font-bold cursor-pointer transition-all hover:brightness-105 shadow-sm"
              style={{
                backgroundColor: 'var(--btn-primary-bg)',
                color: 'var(--btn-primary-text)',
              }}
            >
              <span>Add Lead</span>
            </button>

            {isAddLeadDropdownOpen && (
              <div
                className="absolute right-0 top-full mt-1.5 w-44 rounded-[var(--radius-lg)] border p-1 z-50 animate-in fade-in zoom-in-95 duration-100"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  boxShadow: 'var(--shadow-xl)',
                }}
              >
                <button
                  type="button"
                  onClick={() => { onAddSingleLead(); setIsAddLeadDropdownOpen(false); }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs font-semibold rounded-[var(--radius-md)] cursor-pointer transition-all hover:bg-[var(--color-primary-subtle)] hover:text-[var(--color-primary)] text-left"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <FontAwesomeIcon icon={faPlus} className="w-3 h-3 opacity-70" />
                  <span>Single Lead</span>
                </button>

                <button
                  type="button"
                  onClick={() => { bulkImportInputRef.current?.click(); setIsAddLeadDropdownOpen(false); }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs font-semibold rounded-[var(--radius-md)] cursor-pointer transition-all hover:bg-[var(--color-primary-subtle)] hover:text-[var(--color-primary)] text-left"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <FontAwesomeIcon icon={faArrowDown} className="w-3 h-3 opacity-70" />
                  <span>Bulk Import</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
