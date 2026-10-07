'use client';

import React from 'react';
import { PIPELINE_TABS, ICP_TIERS, POTENTIAL_OPTIONS } from '@/lib/constants';
import CustomDropdown from './CustomDropdown';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faMagnifyingGlass,
  faChevronLeft,
  faChevronRight,
  faBuilding,
  faUsers,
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
}: PipelineFilterBarProps) {
  const showSubTabs = !isYtSorting;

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
            <div className="flex items-center gap-1 p-0.5 rounded-[var(--radius-md)] bg-[var(--bg-app)] border border-[var(--border-subtle)] flex-none">
              <button
                type="button"
                onClick={() => onSubTabChange('company')}
                className="h-6 sm:h-7 flex items-center gap-1.5 px-2.5 text-[11px] font-bold rounded-[var(--radius-sm)] transition-all cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: subTab === 'company' ? 'var(--color-primary)' : 'transparent',
                  color: subTab === 'company' ? 'var(--color-button-text)' : 'var(--text-secondary)',
                  fontSize: 'clamp(10px, 0.65vw, 11.5px)',
                }}
                title={`Company view (${companyCount !== undefined ? companyCount : '—'} companies)`}
              >
                <FontAwesomeIcon icon={faBuilding} className="w-2.5 h-2.5" />
                <span>Company</span>
                {companyCount !== undefined && (
                  <span
                    className="rounded-full px-1.5 py-0.1 text-[9px] font-bold"
                    style={{
                      backgroundColor: subTab === 'company' ? 'rgba(0, 0, 0, 0.15)' : 'var(--bg-surface-hover)',
                      color: subTab === 'company' ? 'var(--color-button-text)' : 'var(--text-muted)',
                    }}
                  >
                    {companyCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => onSubTabChange('people')}
                className="h-6 sm:h-7 flex items-center gap-1.5 px-2.5 text-[11px] font-bold rounded-[var(--radius-sm)] transition-all cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: subTab === 'people' ? 'var(--color-primary)' : 'transparent',
                  color: subTab === 'people' ? 'var(--color-button-text)' : 'var(--text-secondary)',
                  fontSize: 'clamp(10px, 0.65vw, 11.5px)',
                }}
                title={`People view (${peopleCount !== undefined ? peopleCount : '—'} people)`}
              >
                <FontAwesomeIcon icon={faUsers} className="w-2.5 h-2.5" />
                <span>People</span>
                {peopleCount !== undefined && (
                  <span
                    className="rounded-full px-1.5 py-0.1 text-[9px] font-bold"
                    style={{
                      backgroundColor: subTab === 'people' ? 'rgba(0, 0, 0, 0.15)' : 'var(--bg-surface-hover)',
                      color: subTab === 'people' ? 'var(--color-button-text)' : 'var(--text-muted)',
                    }}
                  >
                    {peopleCount}
                  </span>
                )}
              </button>
            </div>

            <div className="h-4 w-[1px] bg-[var(--border-subtle)] mx-0.5 flex-none" />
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
              { value: 'A', label: 'Tier A • Podcast', color: '#10b981', bg: 'rgba(16, 185, 129, 0.12)' },
              { value: 'B', label: 'Tier B • Long Form', color: '#3b82f6', bg: 'rgba(59, 130, 246, 0.12)' },
              { value: 'C', label: 'Tier C • Others', color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.12)' },
              { value: 'unclassified', label: 'Unclassified', color: 'var(--text-muted)', bg: 'var(--bg-app)' },
            ];

            return (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {/* Masterlist (Set-scoped list) */}
                <button
                  type="button"
                  onClick={() => onTierChange('all')}
                  className="h-6 sm:h-7 flex items-center gap-1.5 px-2 text-[11px] font-semibold rounded-[var(--radius-sm)] transition-all cursor-pointer whitespace-nowrap flex-shrink-0"
                  style={{
                    backgroundColor: tierFilter === 'all' ? 'var(--color-primary-subtle)' : 'transparent',
                    color: tierFilter === 'all' ? 'var(--color-primary)' : 'var(--text-secondary)',
                    border: tierFilter === 'all' ? '1px solid var(--color-primary)' : '1px solid transparent',
                    fontSize: 'clamp(10px, 0.65vw, 11.5px)',
                  }}
                  title={`Masterlist - Show all leads in current set (${setScoped.length})`}
                >
                  <span>Masterlist</span>
                  <span
                    className="rounded-full px-1.5 py-0.1 text-[9px] font-bold"
                    style={{
                      backgroundColor: tierFilter === 'all' ? 'var(--color-primary)' : 'var(--bg-surface-hover)',
                      color: tierFilter === 'all' ? '#ffffff' : 'var(--text-muted)',
                    }}
                  >
                    {setScoped.length}
                  </span>
                </button>

                <div className="h-4 w-[1px] bg-[var(--border-subtle)] mx-0.5" />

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
                      className="h-6 sm:h-7 flex items-center gap-1.5 px-2 text-[11px] font-semibold rounded-[var(--radius-sm)] transition-all cursor-pointer whitespace-nowrap flex-shrink-0"
                      style={{
                        backgroundColor: isActive ? tier.bg || 'var(--color-primary-subtle)' : 'transparent',
                        color: isActive ? tier.color || 'var(--color-primary)' : 'var(--text-secondary)',
                        border: isActive ? `1px solid ${tier.color || 'var(--color-primary)'}` : '1px solid transparent',
                        fontSize: 'clamp(10px, 0.65vw, 11.5px)',
                      }}
                      title={`Filter by ${tier.label} (${tierCount})`}
                    >
                      <span
                        className="w-1.5 h-1.5 rounded-full"
                        style={{ backgroundColor: tier.color || 'var(--text-secondary)' }}
                      />
                      <span>{tier.label}</span>
                      <span
                        className="rounded-full px-1.5 py-0.1 text-[9px] font-bold"
                        style={{
                          backgroundColor: isActive ? (tier.color || 'var(--color-primary)') : 'var(--bg-surface-hover)',
                          color: isActive ? '#ffffff' : 'var(--text-muted)',
                        }}
                      >
                        {tierCount}
                      </span>
                    </button>
                  );
                })}
              </div>
            );
          })()
        ) : isEditorView ? null : (
          PIPELINE_TABS.map((tab) => {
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
                className="h-6 sm:h-7 flex items-center gap-1 px-2 text-[11px] font-semibold rounded-[var(--radius-sm)] transition-all cursor-pointer whitespace-nowrap flex-shrink-0"
                style={{
                  backgroundColor: isActive ? 'var(--color-primary-light)' : 'transparent',
                  color: isActive ? 'var(--color-primary)' : 'var(--text-secondary)',
                  border: isActive ? '1px solid var(--color-primary)' : '1px solid transparent',
                  fontSize: 'clamp(10px, 0.65vw, 11.5px)',
                }}
              >
                <span>{tab.label}</span>
                <span
                  className="rounded-full px-1.5 py-0.1 text-[9px]"
                  style={{
                    backgroundColor: isActive ? 'var(--color-primary)' : 'var(--bg-surface-hover)',
                    color: isActive ? '#ffffff' : 'var(--text-muted)',
                  }}
                >
                  {tabCount}
                </span>
              </button>
            );
          })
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
            width: 'clamp(100px, 8vw, 130px)',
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
            placeholder="Filter leads..."
            className="bg-transparent text-[11px] focus:outline-none w-full"
            style={{ color: 'var(--text-primary)' }}
          />
        </div>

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
