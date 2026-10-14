'use client';

import React, { useRef, useState, useEffect, useMemo } from 'react';
import { LeadSet } from '@/types/crm';
import CustomDropdown, { DropdownOption } from './CustomDropdown';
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
} from '@fortawesome/free-solid-svg-icons';

interface PipelineToolbarProps {
  selectedIds: string[];
  totalLeadsCount?: number;
  sets: LeadSet[];
  selectedSetId: string;
  canManageLeads: boolean;
  canDeleteSet?: boolean;
  isYtSorting?: boolean;
  showSets?: boolean;
  showBulkImport?: boolean;
  showAddLead?: boolean;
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
  onClassifyChannels?: () => void;
}

export default function PipelineToolbar({
  selectedIds,
  sets,
  selectedSetId,
  canManageLeads,
  canDeleteSet = true,
  isYtSorting = false,
  showSets = true,
  showBulkImport = true,
  showAddLead = true,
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
  onClassifyChannels,
}: PipelineToolbarProps) {
  const [isExportDropdownOpen, setIsExportDropdownOpen] = useState(false);
  const [isAddLeadDropdownOpen, setIsAddLeadDropdownOpen] = useState(false);
  const exportDropdownRef = useRef<HTMLDivElement>(null);
  const addLeadDropdownRef = useRef<HTMLDivElement>(null);
  const bulkImportInputRef = useRef<HTMLInputElement>(null);

  const setDropdownOptions = useMemo(() => {
    const list: DropdownOption[] = [
      { value: 'all', label: 'All Leads' },
      { value: 'unassigned', label: 'Unassigned Leads' },
    ];

    const sortedSets = [...sets].sort((a, b) => {
      if (b.set_number && a.set_number && b.set_number !== a.set_number) {
        return b.set_number - a.set_number;
      }
      if (a.created_at && b.created_at) {
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      }
      return 0;
    });

    sortedSets.forEach((s) => {
      list.push({
        value: s.id,
        label: s.set_name || `Set #${s.set_number}`,
      });
    });

    return list;
  }, [sets]);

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
            className="flex items-center gap-2 p-1 px-2 border rounded-[var(--small-BorderRadius)] bg-[var(--color-primary-subtle)] animate-in fade-in h-8"
            style={{ borderColor: 'var(--color-primary)' }}
          >
            <span className="font-bold-11" style={{ color: 'var(--color-primary)' }}>
              {selectedIds.length} Selected:
            </span>

            {/* Bulk Delete Button */}
            {canManageLeads && (
              <button
                type="button"
                onClick={onBulkDelete}
                className="flex items-center gap-1 px-2 py-0.5 rounded-[var(--extra-small-BorderRadius)] font-bold-11 cursor-pointer transition-colors"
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
              className="flex items-center gap-1 px-2 py-0.5 rounded-[var(--extra-small-BorderRadius)] font-medium-11 cursor-pointer transition-colors hover:bg-[var(--bg-surface-hover)]"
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

        {/* Set Selector Dropdown & Set Actions (Hidden in Client Category) */}
        {showSets && (
          <div className="flex items-center gap-1.5">
            <CustomDropdown
              value={selectedSetId}
              options={setDropdownOptions}
              placeholder="All Leads"
              onChange={(val) => onSelectSet(val)}
              width="clamp(130px, 11vw, 170px)"
              size="md"
            />

            <button
              type="button"
              onClick={onCreateSetOpen}
              className="huly-btn size-sm surface-control flex items-center gap-1.5 px-2.5 border rounded-[var(--small-BorderRadius)] font-medium-12 cursor-pointer transition-colors hover:bg-[var(--bg-surface-hover)]"
              style={{
                backgroundColor: 'transparent',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
              title="Create New Set / Group"
            >
              <FontAwesomeIcon icon={faFolderPlus} className="w-3 h-3 text-[var(--text-muted)]" />
              <span className="hidden sm:inline">New Set</span>
            </button>

            {/* Set Info & Details Button */}
            {selectedSetId !== 'all' && selectedSetId !== 'unassigned' && (
              <button
                type="button"
                onClick={onSetDetailsOpen}
                className="huly-btn size-sm surface-control flex items-center gap-1.5 px-2.5 border rounded-[var(--small-BorderRadius)] font-medium-12 cursor-pointer transition-colors hover:bg-[var(--bg-surface-hover)]"
                style={{
                  backgroundColor: 'transparent',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
                title="View Set Details & Settings"
              >
                <FontAwesomeIcon icon={faGear} style={{ width: '12px', height: '12px' }} className="text-[var(--text-muted)]" />
                <span className="hidden sm:inline">Set Info</span>
              </button>
            )}

            {/* Delete Set Button (Owner only) */}
            {canDeleteSet && selectedSetId !== 'all' && selectedSetId !== 'unassigned' && (
              <button
                type="button"
                onClick={() => onDeleteSet(selectedSetId)}
                className="huly-btn size-sm surface-control flex items-center gap-1.5 px-2.5 border rounded-[var(--small-BorderRadius)] font-medium-12 cursor-pointer transition-colors hover:bg-[var(--bg-surface-hover)]"
                style={{
                  backgroundColor: 'transparent',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
                title="Delete this Set"
              >
                <FontAwesomeIcon icon={faTrashCan} style={{ width: '12px', height: '12px' }} className="text-[var(--text-muted)]" />
                <span className="hidden sm:inline">Delete Set</span>
              </button>
            )}
          </div>
        )}

        {/* AI Channel Classifier & New Set Actions (YT Sorting mode only) */}
        {isYtSorting && (
          <div className="flex items-center gap-1.5">
            {onClassifyChannels && (
              <button
                type="button"
                onClick={onClassifyChannels}
                className="huly-btn size-sm btn-secondary flex items-center gap-1.5 px-3 rounded-[var(--small-BorderRadius)] font-medium-12 cursor-pointer transition-all"
                title={selectedIds.length > 0 ? `Classify ${selectedIds.length} selected channels with YouTube API` : 'Classify channels in active view / set'}
              >
                <span>{selectedIds.length > 0 ? `Classify (${selectedIds.length})` : 'Classify'}</span>
              </button>
            )}
          </div>
        )}

        {/* Add Lead — Secondary Split Dropdown */}
        {canManageLeads && showAddLead && (
          <div ref={addLeadDropdownRef} className="relative">
            <input
              ref={bulkImportInputRef}
              type="file"
              accept=".csv, .xlsx, .xls, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel"
              onChange={onBulkImportFile}
              className="hidden"
            />

            {!showBulkImport ? (
              <button
                type="button"
                onClick={onAddSingleLead}
                className="huly-btn size-sm btn-secondary flex items-center justify-center px-3 rounded-[var(--small-BorderRadius)] font-medium-12 cursor-pointer transition-all gap-1.5"
              >
                <FontAwesomeIcon icon={faPlus} className="w-2.5 h-2.5 opacity-70" />
                <span>Add Lead</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setIsAddLeadDropdownOpen((prev) => !prev)}
                  className="huly-btn size-sm btn-secondary flex items-center justify-center px-3 rounded-[var(--small-BorderRadius)] font-medium-12 cursor-pointer transition-all"
                >
                  <span>Add Lead</span>
                </button>

                {isAddLeadDropdownOpen && (
                  <div
                    className="absolute right-0 top-full mt-1 w-44 rounded-[var(--medium-BorderRadius)] border p-1 z-50 animate-in fade-in zoom-in-95 duration-100 shadow-lg"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => { onAddSingleLead(); setIsAddLeadDropdownOpen(false); }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 font-medium-12 rounded-[var(--small-BorderRadius)] cursor-pointer transition-all hover:bg-[var(--color-primary-subtle)] hover:text-[var(--color-primary)] text-left"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      <FontAwesomeIcon icon={faPlus} className="w-3 h-3 text-[var(--color-primary)]" />
                      <span>Add Single Lead</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => { bulkImportInputRef.current?.click(); setIsAddLeadDropdownOpen(false); }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 font-medium-12 rounded-[var(--small-BorderRadius)] cursor-pointer transition-all hover:bg-[var(--color-primary-subtle)] hover:text-[var(--color-primary)] text-left"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      <FontAwesomeIcon icon={faArrowDown} className="w-3 h-3 text-[var(--color-primary)]" />
                      <span>Bulk Import File</span>
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        )}
        {/* Export Dropdown (Primary Button Styling - Positioned to the right) */}
        <div ref={exportDropdownRef} className="relative">
          <button
            type="button"
            onClick={() => setIsExportDropdownOpen((prev) => !prev)}
            className="huly-btn size-sm btn-primary flex items-center justify-center px-3 rounded-[var(--small-BorderRadius)] font-medium-12 cursor-pointer transition-all"
            title={selectedIds.length > 0 ? `Export ${selectedIds.length} selected leads` : 'Export Leads'}
          >
            <span>{selectedIds.length > 0 ? `Export (${selectedIds.length})` : 'Export'}</span>
          </button>

          {isExportDropdownOpen && (
            <div
              className="absolute right-0 top-full mt-1 w-44 rounded-[var(--medium-BorderRadius)] border p-1 z-50 animate-in fade-in zoom-in-95 duration-100 shadow-lg"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              {selectedIds.length > 0 && (
                <div className="px-2.5 py-1 mb-1 font-caps-medium-12 text-[var(--color-primary)] border-b border-[var(--border-subtle)]">
                  {selectedIds.length} Selected
                </div>
              )}
              <button
                type="button"
                onClick={() => { onExportExcel(); setIsExportDropdownOpen(false); }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 font-medium-12 rounded-[var(--small-BorderRadius)] cursor-pointer transition-all hover:bg-[var(--color-primary-subtle)] hover:text-[var(--color-primary)] text-left"
                style={{ color: 'var(--text-primary)' }}
              >
                <FontAwesomeIcon icon={faFileExcel} className="w-3.5 h-3.5 text-[var(--color-primary)] flex-shrink-0" />
                <span>Excel (.xlsx)</span>
              </button>

              <button
                type="button"
                onClick={() => { onExportCSV(); setIsExportDropdownOpen(false); }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 font-medium-12 rounded-[var(--small-BorderRadius)] cursor-pointer transition-all hover:bg-[var(--color-primary-subtle)] hover:text-[var(--color-primary)] text-left"
                style={{ color: 'var(--text-primary)' }}
              >
                <FontAwesomeIcon icon={faFileCsv} className="w-3.5 h-3.5 text-[var(--color-primary)] flex-shrink-0" />
                <span>CSV (.csv)</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
