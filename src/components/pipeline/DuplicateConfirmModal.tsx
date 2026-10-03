'use client';

import React, { useState } from 'react';
import { DuplicateMatchItem } from '@/types/crm';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faTriangleExclamation,
  faXmark,
  faLayerGroup,
  faSearch,
} from '@fortawesome/free-solid-svg-icons';

interface DuplicateConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  duplicates: DuplicateMatchItem[];
  totalParsed?: number;
  onConfirmYes: () => void;
  onConfirmNo: () => void;
}

export default function DuplicateConfirmModal({
  isOpen,
  onClose,
  duplicates,
  totalParsed = 0,
  onConfirmYes,
  onConfirmNo,
}: DuplicateConfirmModalProps) {
  const [filterPipeline, setFilterPipeline] = useState<'all' | 'lead' | 'yt_sorting'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  if (!isOpen) return null;

  const totalDuplicates = duplicates.length;
  const cleanLeadsCount = totalParsed > 0 ? Math.max(0, totalParsed - totalDuplicates) : 0;

  // Breakdown by pipeline
  const leadPipelineDuplicates = duplicates.filter(
    (d) => (d.matchedWith?.pipeline_type || 'lead') === 'lead'
  ).length;
  const ytSortingDuplicates = duplicates.filter(
    (d) => d.matchedWith?.pipeline_type === 'yt_sorting'
  ).length;

  // Unique sets affected
  const affectedSets = Array.from(
    new Set(
      duplicates
        .map((d) => d.matchedWith?.set_name)
        .filter((s): s is string => Boolean(s && s.trim().length > 0))
    )
  );

  const filteredItems = duplicates.filter((item) => {
    const pipe = item.matchedWith?.pipeline_type || 'lead';
    if (filterPipeline !== 'all' && pipe !== filterPipeline) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const name = item.lead.name?.toLowerCase() || '';
      const company = item.lead.company?.toLowerCase() || '';
      const email = item.lead.email?.toLowerCase() || '';
      const setName = item.matchedWith?.set_name?.toLowerCase() || '';
      const matchReason = item.matchedReason?.toLowerCase() || '';
      return (
        name.includes(q) ||
        company.includes(q) ||
        email.includes(q) ||
        setName.includes(q) ||
        matchReason.includes(q)
      );
    }
    return true;
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/65 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="w-full max-w-2xl rounded-[var(--radius-xl)] border shadow-2xl overflow-hidden flex flex-col max-h-[88vh] animate-in zoom-in-95 duration-150"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between p-4 pb-3 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-full flex items-center justify-center flex-none"
              style={{
                backgroundColor: 'rgba(245, 158, 11, 0.15)',
                color: '#f59e0b',
              }}
            >
              <FontAwesomeIcon icon={faTriangleExclamation} className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm sm:text-base font-bold text-[var(--text-primary)]">
                  Duplicate Leads Detected
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-500 border border-amber-500/30">
                  {totalDuplicates} {totalDuplicates === 1 ? 'Duplicate' : 'Duplicates'}
                </span>
              </div>
              <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                Conflicts were identified across existing sets &amp; pipelines.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-[var(--radius-sm)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer"
          >
            <FontAwesomeIcon icon={faXmark} className="w-4 h-4" />
          </button>
        </div>

        {/* Dynamic Summary Cards */}
        <div
          className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3 border-b text-xs"
          style={{
            backgroundColor: 'var(--bg-app)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {/* Total parsed & duplicates */}
          <div className="p-2 rounded-[var(--radius-md)] border bg-[var(--bg-surface)] border-[var(--border-subtle)]">
            <span className="text-[10px] font-semibold text-[var(--text-muted)] block uppercase">
              Duplicates / Total
            </span>
            <span className="text-xs font-bold text-amber-500">
              {totalDuplicates}
              {totalParsed > 0 ? (
                <span className="text-[11px] text-[var(--text-muted)] font-normal"> / {totalParsed} rows</span>
              ) : null}
            </span>
          </div>

          {/* Lead Pipeline matches */}
          <div className="p-2 rounded-[var(--radius-md)] border bg-[var(--bg-surface)] border-[var(--border-subtle)]">
            <span className="text-[10px] font-semibold text-[var(--text-muted)] block uppercase">
              In Lead Pipeline
            </span>
            <span className="text-xs font-bold text-[var(--text-primary)]">
              {leadPipelineDuplicates} lead{leadPipelineDuplicates === 1 ? '' : 's'}
            </span>
          </div>

          {/* YT Sorting matches */}
          <div className="p-2 rounded-[var(--radius-md)] border bg-[var(--bg-surface)] border-[var(--border-subtle)]">
            <span className="text-[10px] font-semibold text-[var(--text-muted)] block uppercase">
              In YT Sorting
            </span>
            <span className="text-xs font-bold text-[var(--text-primary)]">
              {ytSortingDuplicates} lead{ytSortingDuplicates === 1 ? '' : 's'}
            </span>
          </div>

          {/* Sets affected */}
          <div className="p-2 rounded-[var(--radius-md)] border bg-[var(--bg-surface)] border-[var(--border-subtle)]">
            <span className="text-[10px] font-semibold text-[var(--text-muted)] block uppercase">
              Sets Involved
            </span>
            <span className="text-xs font-bold text-[var(--text-primary)] truncate block" title={affectedSets.join(', ')}>
              {affectedSets.length > 0 ? `${affectedSets.length} Set(s)` : 'Unassigned'}
            </span>
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="p-3 border-b flex flex-wrap items-center justify-between gap-2 bg-[var(--bg-surface)] border-[var(--border-subtle)]">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setFilterPipeline('all')}
              className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors ${
                filterPipeline === 'all'
                  ? 'bg-[var(--color-primary)] text-white'
                  : 'bg-[var(--bg-app)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]'
              }`}
            >
              All ({totalDuplicates})
            </button>
            <button
              type="button"
              onClick={() => setFilterPipeline('lead')}
              className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors ${
                filterPipeline === 'lead'
                  ? 'bg-[var(--color-primary)] text-white'
                  : 'bg-[var(--bg-app)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]'
              }`}
            >
              Lead Pipeline ({leadPipelineDuplicates})
            </button>
            <button
              type="button"
              onClick={() => setFilterPipeline('yt_sorting')}
              className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors ${
                filterPipeline === 'yt_sorting'
                  ? 'bg-[var(--color-primary)] text-white'
                  : 'bg-[var(--bg-app)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]'
              }`}
            >
              YT Sorting ({ytSortingDuplicates})
            </button>
          </div>

          <div className="relative flex-1 max-w-[200px]">
            <input
              type="text"
              placeholder="Search duplicates..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-7 pr-2 py-1 text-[11px] rounded-[var(--radius-sm)] border bg-[var(--bg-app)] border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--color-primary)]"
            />
            <FontAwesomeIcon
              icon={faSearch}
              className="w-3 h-3 absolute left-2 top-2 text-[var(--text-muted)] pointer-events-none"
            />
          </div>
        </div>

        {/* Modal Duplicate List */}
        <div className="p-3 space-y-2 overflow-y-auto flex-1 min-h-0 bg-[var(--bg-app)]">
          <div
            className="border rounded-[var(--radius-md)] overflow-hidden divide-y divide-[var(--border-subtle)] bg-[var(--bg-surface)]"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="px-3 py-2 bg-[var(--bg-surface-hover)] text-[10px] font-bold text-[var(--text-muted)] grid grid-cols-12 gap-2 uppercase tracking-wider">
              <span className="col-span-5">Incoming Lead</span>
              <span className="col-span-4">Existing Set &amp; Pipeline</span>
              <span className="col-span-3 text-right">Matched Identifier</span>
            </div>

            <div className="max-h-60 overflow-y-auto divide-y divide-[var(--border-subtle)]">
              {filteredItems.length === 0 ? (
                <div className="p-4 text-center text-xs text-[var(--text-muted)]">
                  No duplicates match the active search/filter.
                </div>
              ) : (
                filteredItems.map((item, idx) => {
                  const lead = item.lead;
                  const matched = item.matchedWith;
                  const isYt = matched?.pipeline_type === 'yt_sorting';

                  return (
                    <div
                      key={idx}
                      className="p-2.5 px-3 grid grid-cols-12 gap-2 items-center text-xs hover:bg-[var(--bg-surface-hover)] transition-colors"
                    >
                      {/* Incoming lead info */}
                      <div className="col-span-5 min-w-0">
                        <p className="font-bold text-[var(--text-primary)] truncate">
                          {lead.company || lead.name || 'Unnamed Prospect'}
                        </p>
                        {lead.name && lead.name !== lead.company && (
                          <p className="text-[10.5px] text-[var(--text-secondary)] truncate">
                            {lead.name}
                          </p>
                        )}
                        {lead.email && (
                          <p className="text-[10px] text-[var(--text-muted)] font-mono truncate">
                            {lead.email}
                          </p>
                        )}
                      </div>

                      {/* Matched set & pipeline location */}
                      <div className="col-span-4 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold uppercase tracking-wider ${
                              isYt
                                ? 'bg-purple-500/15 text-purple-400 border border-purple-500/30'
                                : 'bg-blue-500/15 text-blue-400 border border-blue-500/30'
                            }`}
                          >
                            {isYt ? 'YT Sorting' : 'Lead Pipeline'}
                          </span>

                          <span className="text-[11px] font-semibold text-[var(--text-primary)] truncate flex items-center gap-1">
                            <FontAwesomeIcon icon={faLayerGroup} className="w-2.5 h-2.5 text-[var(--text-muted)] flex-none" />
                            <span className="truncate">{matched?.set_name || 'Unassigned'}</span>
                          </span>
                        </div>
                        {matched?.name && matched.name !== lead.name && (
                          <p className="text-[10px] text-[var(--text-muted)] truncate mt-0.5">
                            Existing: {matched.name}
                          </p>
                        )}
                      </div>

                      {/* Matched identifier */}
                      <div className="col-span-3 text-right min-w-0">
                        <span className="inline-block px-2 py-0.5 rounded text-[10px] font-semibold bg-[var(--bg-app)] border border-[var(--border-subtle)] text-[var(--text-secondary)] max-w-full truncate font-mono">
                          {item.matchedReason || lead.youtube || lead.website || lead.linkedin || lead.email || 'Duplicate match'}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Modal Actions */}
        <div
          className="flex flex-col sm:flex-row items-center justify-between p-3.5 gap-2 border-t bg-[var(--bg-surface)]"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="text-[11px] text-[var(--text-muted)] text-center sm:text-left">
            {cleanLeadsCount > 0 ? (
              <span>
                <strong className="text-emerald-500 font-semibold">{cleanLeadsCount} clean lead(s)</strong> will be imported.
              </span>
            ) : (
              <span>All rows in this file are duplicates.</span>
            )}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={() => {
                onConfirmNo();
                onClose();
              }}
              className="flex-1 sm:flex-none px-4 py-2 border rounded-[var(--radius-md)] text-xs font-semibold cursor-pointer transition-colors bg-[var(--bg-app)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-primary)] border-[var(--border-subtle)]"
            >
              Skip Duplicates ({cleanLeadsCount} New)
            </button>
            <button
              type="button"
              onClick={() => {
                onConfirmYes();
                onClose();
              }}
              className="flex-1 sm:flex-none px-4 py-2 rounded-[var(--radius-md)] text-xs font-bold cursor-pointer transition-all shadow-sm bg-[var(--color-primary)] text-white hover:brightness-110"
            >
              Import All ({totalDuplicates + cleanLeadsCount})
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

