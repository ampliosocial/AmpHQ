'use client';

import React from 'react';
import { PIPELINE_TABS, ICP_TIERS, POTENTIAL_OPTIONS } from '@/lib/constants';
import CustomDropdown from './CustomDropdown';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faMagnifyingGlass,
  faChevronLeft,
  faChevronRight,
  faUserPlus,
  faArrowRightToBracket,
} from '@fortawesome/free-solid-svg-icons';
import { Guest } from '@/types/crm';

interface PipelineFilterBarProps {
  isYtSorting: boolean;
  isEditorView: boolean;
  activeTab: string;
  onTabChange: (tab: string) => void;
  allGuests: Guest[];
  selectedSetId: string;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  statusFilter: string;
  onStatusChange: (status: string) => void;
  activeStatuses: { value: string; label: string; color?: string; bg?: string }[];
  icpFilter: string;
  onIcpChange: (icp: string) => void;
  potentialFilter: string;
  onPotentialChange: (potential: string) => void;
  tierFilter?: string;
  onTierChange?: (tier: string) => void;
  currentPage: number;
  totalPages: number;
  onPrevPage: () => void;
  onNextPage: () => void;
  // Sub-tabs: 'company' | 'people'
  subTab?: 'company' | 'people';
  onSubTabChange?: (subTab: 'company' | 'people') => void;
  companyCount?: number;
  peopleCount?: number;
  focusedCompany?: string;
  onClearFocusedCompany?: () => void;
  onImportPOCs?: (file: File) => void;
  onMoveToLeads?: () => void;
  canManageLeads?: boolean;
}

export default function PipelineFilterBar({
  isYtSorting,
  isEditorView,
  activeTab,
  onTabChange,
  allGuests,
  selectedSetId,
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusChange,
  activeStatuses,
  icpFilter,
  onIcpChange,
  potentialFilter,
  onPotentialChange,
  tierFilter = 'all',
  onTierChange = () => { },
  currentPage,
  totalPages,
  onPrevPage,
  onNextPage,
  subTab = 'company',
  onSubTabChange,
  companyCount,
  peopleCount,
  focusedCompany,
  onClearFocusedCompany,
  onImportPOCs,
  onMoveToLeads,
  canManageLeads = true,
}: PipelineFilterBarProps) {
  const showSubTabs = !isYtSorting;
  const pocFileInputRef = React.useRef<HTMLInputElement | null>(null);

  const handlePocFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && onImportPOCs) {
      onImportPOCs(file);
    }
    e.target.value = '';
  };

  return (
    <div
      className="flex flex-col lg:flex-row lg:items-center justify-between gap-2 p-2 border rounded-[var(--radius-lg)]"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      {/* Strategy Tabs / Sorting Pipeline Indicator / Company & People Sub-tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto min-w-0 py-0.5 no-scrollbar">
        {/* Company & People Sub-tabs for Lead & Editor Pipeline */}
        {showSubTabs && onSubTabChange && (
          <>
            <div className="flex items-center gap-4 flex-none border-b border-transparent">
              <button
                type="button"
                onClick={() => onSubTabChange('company')}
                className="relative pb-1.5 pt-0.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5"
                style={{
                  color: subTab === 'company' ? 'var(--color-primary)' : 'var(--text-secondary)',
                }}
                title={`Company view (${companyCount !== undefined ? companyCount : '—'} companies)`}
              >
                <span>Company</span>
                {companyCount !== undefined && (
                  <span
                    className="text-[10px] font-medium opacity-75"
                    style={{
                      color: subTab === 'company' ? 'var(--color-primary)' : 'var(--text-muted)',
                    }}
                  >
                    ({companyCount})
                  </span>
                )}
                {subTab === 'company' && (
                  <span
                    className="absolute bottom-0 left-0 right-0 h-[2px] rounded-full"
                    style={{ backgroundColor: 'var(--color-primary)' }}
                  />
                )}
              </button>

              <button
                type="button"
                onClick={() => onSubTabChange('people')}
                className="relative pb-1.5 pt-0.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5"
                style={{
                  color: subTab === 'people' ? 'var(--color-primary)' : 'var(--text-secondary)',
                }}
                title={`People view (${peopleCount !== undefined ? peopleCount : '—'} people)`}
              >
                <span>People</span>
                {peopleCount !== undefined && (
                  <span
                    className="text-[10px] font-medium opacity-75"
                    style={{
                      color: subTab === 'people' ? 'var(--color-primary)' : 'var(--text-muted)',
                    }}
                  >
                    ({peopleCount})
                  </span>
                )}
                {subTab === 'people' && (
                  <span
                    className="absolute bottom-0 left-0 right-0 h-[2px] rounded-full"
                    style={{ backgroundColor: 'var(--color-primary)' }}
                  />
                )}
              </button>
            </div>

            {focusedCompany && (
              <div
                className="flex items-center gap-1.5 px-2 py-0.5 rounded-[var(--radius-sm)] text-[11px] font-medium border flex-none"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--color-primary)',
                  color: 'var(--color-primary)',
                }}
                title={`Filtering by company: ${focusedCompany}`}
              >
                <span className="truncate max-w-[120px]">{focusedCompany}</span>
                {onClearFocusedCompany && (
                  <button
                    type="button"
                    onClick={onClearFocusedCompany}
                    className="hover:opacity-75 transition-opacity cursor-pointer p-0.5"
                    title="Clear company filter"
                  >
                    ✕
                  </button>
                )}
              </div>
            )}

            <div className="h-4 w-[1px] bg-[var(--border-subtle)] mx-2 flex-none" />
          </>
        )}

        {isYtSorting ? (
          (() => {
            const setScoped =
              selectedSetId === 'all'
                ? allGuests
                : selectedSetId === 'unassigned'
                  ? allGuests.filter((g) => !g.set_id)
                  : allGuests.filter((g) => g.set_id === selectedSetId);

            const tierTabs = [
              { value: 'A', label: 'Tier A • Podcast', color: '#10b981' },
              { value: 'B', label: 'Tier B • Long Form', color: '#3b82f6' },
              { value: 'C', label: 'Tier C • Others', color: '#f59e0b' },
              { value: 'unclassified', label: 'Unclassified', color: 'var(--text-muted)' },
            ];

            return (
              <div className="flex items-center gap-4 overflow-x-auto no-scrollbar">
                {/* Masterlist (Set-scoped list) */}
                <button
                  type="button"
                  onClick={() => onTierChange('all')}
                  className="relative pb-1.5 pt-0.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap flex-shrink-0 flex items-center gap-1.5"
                  style={{
                    color: tierFilter === 'all' ? 'var(--color-primary)' : 'var(--text-secondary)',
                  }}
                  title={`Masterlist - Show all leads in current set (${setScoped.length})`}
                >
                  <span>Masterlist</span>
                  <span
                    className="text-[10px] font-medium opacity-75"
                    style={{
                      color: tierFilter === 'all' ? 'var(--color-primary)' : 'var(--text-muted)',
                    }}
                  >
                    ({setScoped.length})
                  </span>
                  {tierFilter === 'all' && (
                    <span
                      className="absolute bottom-0 left-0 right-0 h-[2px] rounded-full"
                      style={{ backgroundColor: 'var(--color-primary)' }}
                    />
                  )}
                </button>

                {/* 4 Classification Tier Tabs with dynamic set-scoped counts */}
                {tierTabs.map((tier) => {
                  const isActive = tierFilter === tier.value;
                  const tierCount = setScoped.filter((g) => {
                    const t = g.yt_classification?.tier;
                    if (tier.value === 'unclassified') return !t;
                    return t === tier.value;
                  }).length;

                  return (
                    <button
                      key={tier.value}
                      type="button"
                      onClick={() => onTierChange(isActive ? 'all' : tier.value)}
                      className="relative pb-1.5 pt-0.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap flex-shrink-0 flex items-center gap-1.5"
                      style={{
                        color: isActive ? tier.color || 'var(--color-primary)' : 'var(--text-secondary)',
                      }}
                      title={`Filter by ${tier.label} (${tierCount})`}
                    >
                      <span
                        className="w-1.5 h-1.5 rounded-full"
                        style={{ backgroundColor: tier.color || 'var(--text-secondary)' }}
                      />
                      <span>{tier.label}</span>
                      <span
                        className="text-[10px] font-medium opacity-75"
                        style={{
                          color: isActive ? tier.color || 'var(--color-primary)' : 'var(--text-muted)',
                        }}
                      >
                        ({tierCount})
                      </span>
                      {isActive && (
                        <span
                          className="absolute bottom-0 left-0 right-0 h-[2px] rounded-full"
                          style={{ backgroundColor: tier.color || 'var(--color-primary)' }}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })()
        ) : isEditorView ? null : (
          <div className="flex items-center gap-4 overflow-x-auto no-scrollbar">
            {PIPELINE_TABS.map((tab) => {
              const isActive = activeTab === tab.value;
              const setScoped =
                selectedSetId === 'all'
                  ? allGuests
                  : selectedSetId === 'unassigned'
                    ? allGuests.filter((g) => !g.set_id)
                    : allGuests.filter((g) => g.set_id === selectedSetId);

              const tabCount =
                tab.value === 'all'
                  ? setScoped.length
                  : setScoped.filter((g) => g.outreach_channel === tab.value).length;

              return (
                <button
                  key={tab.value}
                  onClick={() => onTabChange(tab.value)}
                  className="relative pb-1.5 pt-0.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap flex-shrink-0 flex items-center gap-1.5"
                  style={{
                    color: isActive ? 'var(--color-primary)' : 'var(--text-secondary)',
                  }}
                >
                  <span>{tab.label}</span>
                  <span
                    className="text-[10px] font-medium opacity-75"
                    style={{
                      color: isActive ? 'var(--color-primary)' : 'var(--text-muted)',
                    }}
                  >
                    ({tabCount})
                  </span>
                  {isActive && (
                    <span
                      className="absolute bottom-0 left-0 right-0 h-[2px] rounded-full"
                      style={{ backgroundColor: 'var(--color-primary)' }}
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Search, Filters & Pagination Controls - Compact Inline Row */}
      <div className="flex items-center gap-1.5 flex-nowrap overflow-x-auto min-w-0 justify-end">
        {/* Quick Search */}
        <div
          className="h-7 flex items-center px-2 border rounded-[var(--radius-sm)] flex-shrink-0"
          style={{
            backgroundColor: 'var(--bg-app)',
            borderColor: 'var(--border-subtle)',
            width: 'clamp(120px, 12vw, 180px)',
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
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search leads..."
            className="bg-transparent text-[11px] focus:outline-none w-full text-[var(--text-primary)] min-w-0"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="text-[10px] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors ml-1 p-0.5 cursor-pointer flex-none"
              title="Clear search"
            >
              ✕
            </button>
          )}
        </div>

        {/* Copy to Leads Button (Shown on YT Sorting page beside search bar) */}
        {isYtSorting && onMoveToLeads && canManageLeads && (
          <button
            type="button"
            onClick={onMoveToLeads}
            className="h-7 px-2.5 flex items-center gap-1.5 text-[11px] font-semibold rounded-[var(--radius-sm)] transition-colors flex-shrink-0 cursor-pointer shadow-xs border"
            style={{
              backgroundColor: 'var(--color-primary)',
              color: 'var(--color-button-text)',
              borderColor: 'var(--color-primary)',
            }}
            title="Copy selected rows or all rows from this view to Lead Pipeline in a new Set"
          >
            <FontAwesomeIcon icon={faArrowRightToBracket} className="w-2.5 h-2.5" />
            <span>Copy to Leads</span>
          </button>
        )}

        {/* Add POCs Button (Only shown in outreach/lead pipelines when handler provided) */}
        {showSubTabs && onImportPOCs && canManageLeads && (
          <>
            <input
              type="file"
              ref={pocFileInputRef}
              onChange={handlePocFileSelected}
              accept=".csv,.xlsx,.xls"
              className="hidden"
            />
            <button
              type="button"
              onClick={() => pocFileInputRef.current?.click()}
              className="h-7 px-2.5 flex items-center gap-1.5 text-[11px] font-semibold rounded-[var(--radius-sm)] transition-colors flex-shrink-0 cursor-pointer shadow-xs border"
              style={{
                backgroundColor: 'var(--color-primary)',
                color: 'var(--color-button-text)',
                borderColor: 'var(--color-primary)',
              }}
              title="Import POCs/People for companies in this set"
            >
              <FontAwesomeIcon icon={faUserPlus} className="w-2.5 h-2.5" />
              <span>Add POCs</span>
            </button>
          </>
        )}

        {/* Potential Select for YT Sorting */}
        {isYtSorting && (
          <CustomDropdown
            value={potentialFilter}
            options={[
              { value: 'all', label: 'All Potentials' },
              ...POTENTIAL_OPTIONS,
            ]}
            isStatus={true}
            onChange={(val) => onPotentialChange(val)}
            width="115px"
          />
        )}

        {/* Status Select (Outreach / Editor views only) */}
        {!isYtSorting && (
          <CustomDropdown
            value={statusFilter}
            options={[
              { value: 'all', label: 'All Statuses' },
              ...activeStatuses,
            ]}
            onChange={(val) => onStatusChange(val)}
            width="105px"
          />
        )}

        {/* ICP Select (Outreach view only) */}
        {!isEditorView && !isYtSorting && (
          <CustomDropdown
            value={icpFilter}
            options={[
              { value: 'all', label: 'All ICP Tiers' },
              ...ICP_TIERS,
            ]}
            onChange={(val) => onIcpChange(val)}
            width="105px"
          />
        )}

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
            onClick={onPrevPage}
            className="h-5 w-5 flex items-center justify-center rounded text-[10px] disabled:opacity-30 disabled:cursor-not-allowed hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
            style={{ color: 'var(--text-secondary)' }}
            title="Previous 20 rows"
          >
            <FontAwesomeIcon icon={faChevronLeft} className="w-2 h-2" />
          </button>
          <span className="text-[10px] font-bold px-0.5 whitespace-nowrap" style={{ color: 'var(--text-primary)' }}>
            {currentPage}/{totalPages}
          </span>
          <button
            type="button"
            disabled={currentPage >= totalPages}
            onClick={onNextPage}
            className="h-5 w-5 flex items-center justify-center rounded text-[10px] disabled:opacity-30 disabled:cursor-not-allowed hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
            style={{ color: 'var(--text-secondary)' }}
            title="Next 20 rows"
          >
            <FontAwesomeIcon icon={faChevronRight} className="w-2 h-2" />
          </button>
        </div>
      </div>
    </div>
  );
}
