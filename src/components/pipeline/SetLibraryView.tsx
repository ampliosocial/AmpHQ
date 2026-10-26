'use client';

import React, { useState, useMemo, useEffect, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LeadSet, Guest, UserRole } from '@/types/crm';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faTrashCan,
  faMagnifyingGlass,
  faPen,
  faPlus,
  faArrowUpRightFromSquare,
  faSpinner,
} from '@fortawesome/free-solid-svg-icons';
import dynamic from 'next/dynamic';
import { deleteLeadSetAction, updateLeadSetAction, createLeadSetAction } from '@/actions/sets';
import { bulkImportGuestsAction } from '@/actions/leads';
import { parseLeadFile } from '@/lib/importers/leadFileImporter';
import { formatDate } from '@/lib/utils';
import { detectDuplicateLeads } from '@/lib/importers/duplicateDetector';
import { useDraggableTable } from '@/hooks/useDraggableTable';

const CreateSetModal = dynamic(() => import('@/components/pipeline/CreateSetModal'), { ssr: false });
const SetDetailsModal = dynamic(() => import('@/components/pipeline/SetDetailsModal'), { ssr: false });
const ConfirmModal = dynamic(() => import('@/components/common/ConfirmModal'), { ssr: false });
const DuplicateConfirmModal = dynamic(() => import('@/components/pipeline/DuplicateConfirmModal'), { ssr: false });

interface SetLibraryViewProps {
  initialSets: LeadSet[];
  initialGuests: Guest[];
  pipelineType: 'yt_sorting' | 'lead';
  title?: string;
  description?: string;
  pipelineHref?: string;
  currentUserRole?: UserRole;
  currentUserName?: string;
  currentUserId?: string;
  editorsList?: { id: string; name: string }[];
  highlightedSetId?: string;
}

export default function SetLibraryView({
  initialSets,
  initialGuests,
  pipelineType,
  pipelineHref = '/yt-sorting',
  currentUserRole = 'agency_owner',
  currentUserName,
  currentUserId,
  editorsList,
  highlightedSetId,
}: SetLibraryViewProps) {
  const [sets, setSets] = useState<LeadSet[]>(initialSets);
  const [guests, setGuests] = useState<Guest[]>(initialGuests);
  const [searchQuery, setSearchQuery] = useState('');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingSet, setEditingSet] = useState<LeadSet | null>(null);
  const [highlightedId, setHighlightedId] = useState<string | undefined>(highlightedSetId);
  const [openingSetId, setOpeningSetId] = useState<string | null>(null);
  const router = useRouter();
  const [, startTransition] = useTransition();
  const { containerProps } = useDraggableTable();

  // Auto-scroll and highlight target set if specified
  useEffect(() => {
    if (highlightedSetId) {
      setHighlightedId(highlightedSetId);
      const timer = setTimeout(() => {
        const el = document.getElementById(`set-row-${highlightedSetId}`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 200);
      return () => clearTimeout(timer);
    }
  }, [highlightedSetId]);

  const handleOpenSet = (e: React.MouseEvent, setId: string) => {
    e.preventDefault();
    setOpeningSetId(setId);
    try {
      const storageKey =
        pipelineType === 'yt_sorting'
          ? 'amphq_yt_sorting_selected_set_id'
          : 'amphq_selected_set_id';
      localStorage.setItem(storageKey, setId);
      window.dispatchEvent(new Event('amphq_storage_change'));
    } catch {
      // Ignore
    }

    startTransition(() => {
      router.push(`${pipelineHref}?set=${setId}`);
    });
  };

  const [confirmModalConfig, setConfirmModalConfig] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    type?: 'danger' | 'warning' | 'info' | 'success';
    confirmText?: string;
    cancelText?: string;
    onConfirm?: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
  });

  const [duplicateModalConfig, setDuplicateModalConfig] = useState<{
    isOpen: boolean;
    duplicates: (Partial<Guest> & { matchedReason?: string })[];
    totalLeadsCount?: number;
    onConfirmYes: () => void;
    onConfirmNo: () => void;
    onCancel?: () => void;
  }>({
    isOpen: false,
    duplicates: [],
    onConfirmYes: () => { },
    onConfirmNo: () => { },
  });

  const nextSetNumber = useMemo(() => {
    if (sets.length === 0) return 1;
    const maxNum = Math.max(...sets.map((s) => s.set_number || 0));
    return maxNum + 1;
  }, [sets]);

  // Filtered sets by search query
  const filteredSets = useMemo(() => {
    if (!searchQuery.trim()) return sets;
    const q = searchQuery.toLowerCase();
    return sets.filter(
      (s) =>
        s.set_name?.toLowerCase().includes(q) ||
        s.creator_name?.toLowerCase().includes(q) ||
        `#${s.set_number}`.includes(q)
    );
  }, [sets, searchQuery]);

  // Lead breakdown statistics per set
  const setMetrics = useMemo(() => {
    const stats: Record<
      string,
      {
        total: number;
        tierA: number;
        tierB: number;
        tierC: number;
        contacted: number;
        meetings: number;
        closed: number;
      }
    > = {};

    const isPersonLead = (g: Guest) => {
      const coLower = (g.company || '').trim().toLowerCase();
      const nameLower = (g.name || '').trim().toLowerCase();
      return Boolean(nameLower && nameLower !== coLower);
    };

    const setCompanySets: Record<string, Set<string>> = {};

    for (const g of guests) {
      if (g.set_id) {
        if (!stats[g.set_id]) {
          stats[g.set_id] = { total: 0, tierA: 0, tierB: 0, tierC: 0, contacted: 0, meetings: 0, closed: 0 };
          setCompanySets[g.set_id] = new Set<string>();
        }
        
        if (!isPersonLead(g)) {
          setCompanySets[g.set_id].add(g.company?.trim().toLowerCase() || `solo_${g.id}`);
        }

        const tier = g.yt_classification?.tier;
        if (tier === 'A') stats[g.set_id].tierA += 1;
        else if (tier === 'B') stats[g.set_id].tierB += 1;
        else if (tier === 'C') stats[g.set_id].tierC += 1;

        if (g.status === 'contacted' || (g.touches && g.touches.length > 0)) stats[g.set_id].contacted += 1;
        if (g.status === 'meeting') stats[g.set_id].meetings += 1;
        if (g.status === 'closed') stats[g.set_id].closed += 1;
      }
    }

    // Set total to distinct companies (or fallback to all records if no company rows)
    Object.keys(stats).forEach((setId) => {
      const distinctCos = setCompanySets[setId];
      if (distinctCos && distinctCos.size > 0) {
        stats[setId].total = distinctCos.size;
      }
    });
    return stats;
  }, [guests]);

  const isOwnerOfSet = (setObj?: LeadSet | null): boolean => {
    if (!setObj) return false;
    return (
      (Boolean(setObj.created_by && currentUserId) && setObj.created_by === currentUserId) ||
      (Boolean(currentUserName && setObj.creator_name) && Boolean(currentUserName) && setObj.creator_name?.trim().toLowerCase() === currentUserName?.trim().toLowerCase())
    );
  };

  const handleCreateSet = async (setName: string, creatorName?: string, file?: File) => {
    const creator = creatorName || currentUserName || undefined;
    const res = await createLeadSetAction(setName, creator, nextSetNumber, pipelineType);
    if (res.success && res.data) {
      const newSet = res.data;
      setSets((prev) => [newSet, ...prev]);

      if (file) {
        try {
          const parsed = await parseLeadFile(file, pipelineType);
          if (parsed.leads.length > 0) {
            const executeImport = async (leadsToImport: Partial<Guest>[]) => {
              const importRes = await bulkImportGuestsAction(
                leadsToImport,
                { setId: newSet.id, setName: newSet.set_name, setNumber: newSet.set_number },
                pipelineType
              );
              if (importRes.success && importRes.data) {
                setGuests((prev) => [...importRes.data!, ...prev]);
              }
            };

            const { hasDuplicates, duplicateLeads, nonDuplicateLeads } = detectDuplicateLeads(
              parsed.leads,
              guests,
              pipelineType
            );

            if (hasDuplicates) {
              setDuplicateModalConfig({
                isOpen: true,
                duplicates: duplicateLeads,
                totalLeadsCount: parsed.leads.length,
                onConfirmYes: () => {
                  executeImport(parsed.leads);
                },
                onConfirmNo: () => {
                  if (nonDuplicateLeads.length > 0) {
                    executeImport(nonDuplicateLeads);
                  }
                },
              });
            } else {
              await executeImport(parsed.leads);
            }
          }
        } catch (err) {
          console.error('File import into set failed:', err);
        }
      }
    }
  };

  const handleUpdateSet = async (
    setId: string,
    updates: { setName?: string; creatorName?: string; allowedUserIds?: string[] }
  ) => {
    const res = await updateLeadSetAction(setId, { ...updates, pipelineType });
    if (res.success && res.data) {
      setSets((prev) => prev.map((s) => (s.id === setId ? res.data! : s)));
    }
  };

  const executeDeleteSet = async (setId: string) => {
    setSets((prev) => prev.filter((s) => s.id !== setId));
    setGuests((prev) =>
      prev.filter((g) => {
        if (g.set_id !== setId) return true;
        return g.status === 'ongoing' || g.status === 'edited';
      })
    );
    try {
      const storageKey =
        pipelineType === 'yt_sorting'
          ? 'amphq_yt_sorting_selected_set_id'
          : 'amphq_selected_set_id';
      if (localStorage.getItem(storageKey) === setId) {
        localStorage.setItem(storageKey, 'all');
        window.dispatchEvent(new Event('amphq_storage_change'));
      }
    } catch {
      // Ignore
    }
    await deleteLeadSetAction(setId, true);
  };

  const handleDeleteSet = (setId: string) => {
    const targetSet = sets.find((s) => s.id === setId);
    const count = setMetrics[setId]?.total || 0;

    setConfirmModalConfig({
      isOpen: true,
      title: `Delete Set "${targetSet?.set_name || 'Set'}"`,
      message: `Are you sure you want to delete this set${count > 0 ? ` and its ${count} lead(s)` : ''}? This action cannot be undone.`,
      type: 'danger',
      confirmText: 'Delete Set & Leads',
      cancelText: 'Cancel',
      onConfirm: () => executeDeleteSet(setId),
    });
  };

  const isYt = pipelineType === 'yt_sorting';

  if (openingSetId) {
    return (
      <div className="w-full min-h-[60vh] flex items-center justify-center animate-in fade-in duration-200">
        <div
          className="w-8 h-8 rounded-full border-2 border-t-transparent animate-spin"
          style={{
            borderColor: 'var(--border-subtle)',
            borderTopColor: 'var(--color-primary)',
          }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4 w-full min-w-0 relative">
      {/* Top Header / Actions */}
      <div
        className="flex items-center justify-between gap-3 p-2.5 sm:p-3 rounded-[var(--radius-lg)] border"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="flex items-center gap-2 flex-1 max-w-sm">
          {/* Quick Search */}
          <div
            className="h-8 flex items-center px-2.5 border rounded-[var(--radius-md)] w-full"
            style={{
              backgroundColor: 'var(--bg-app)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <FontAwesomeIcon icon={faMagnifyingGlass} className="w-3 h-3 mr-1.5 text-[var(--text-muted)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search sets..."
              className="bg-transparent text-xs focus:outline-none w-full"
              style={{ color: 'var(--text-primary)' }}
            />
          </div>
        </div>

        <div className="flex items-center gap-2 justify-end">
          {/* New Set Button */}
          <button
            type="button"
            onClick={() => setIsCreateModalOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-[var(--radius-md)] text-xs font-bold cursor-pointer transition-all shadow-sm flex-none bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary-hover)] active:scale-95"
          >
            <FontAwesomeIcon icon={faPlus} className="w-3 h-3" />
            <span>New Set</span>
          </button>
        </div>
      </div>

      {/* Rows & Columns Table */}
      <div
        className="border rounded-[var(--medium-BorderRadius)] overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div
          {...containerProps}
          className={`overflow-x-auto w-full ${containerProps.className}`}
        >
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
                <th className="font-caps-medium-12 w-16 min-w-[60px]" style={{ color: 'var(--text-secondary)' }}>
                  Set #
                </th>
                <th className="font-caps-medium-12 min-w-[160px] sm:w-[26%]" style={{ color: 'var(--text-secondary)' }}>
                  Set Name
                </th>
                <th className="font-caps-medium-12 min-w-[120px] sm:w-[18%]" style={{ color: 'var(--text-secondary)' }}>
                  Created By
                </th>
                <th className="font-caps-medium-12 min-w-[110px]" style={{ color: 'var(--text-secondary)' }}>
                  Date Created
                </th>
                <th className="font-caps-medium-12 min-w-[90px] text-center" style={{ color: 'var(--text-secondary)' }}>
                  Total Leads
                </th>
                {isYt ? (
                  <th className="font-caps-medium-12 min-w-[180px]" style={{ color: 'var(--text-secondary)' }}>
                    Classification Breakdown
                  </th>
                ) : (
                  <th className="font-caps-medium-12 min-w-[180px]" style={{ color: 'var(--text-secondary)' }}>
                    Outreach Progress
                  </th>
                )}
                <th className="font-caps-medium-12 text-right min-w-[120px]" style={{ color: 'var(--text-secondary)' }}>
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {filteredSets.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 px-4 text-center font-regular-12 text-[var(--text-muted)]">
                    {searchQuery ? 'No sets match your search query.' : 'No sets created yet. Click "New Set" to create your first organized batch.'}
                  </td>
                </tr>
              ) : (
                filteredSets.map((set) => {
                  const stats = setMetrics[set.id] || {
                    total: 0,
                    tierA: 0,
                    tierB: 0,
                    tierC: 0,
                    contacted: 0,
                    meetings: 0,
                    closed: 0,
                  };

                  const createdDate = formatDate(set.created_at);
                  const isOwner = isOwnerOfSet(set);
                  const isHighlighted = set.id === highlightedId;

                  return (
                    <tr
                      key={set.id}
                      id={`set-row-${set.id}`}
                      className={`transition-all group ${
                        isHighlighted
                          ? 'bg-[var(--color-primary-subtle)] ring-1 ring-[var(--color-primary)]'
                          : 'hover:bg-[var(--bg-surface-hover)]'
                      }`}
                    >
                      {/* Set Number */}
                      <td className="py-2 px-1 sm:px-2">
                        <span
                          className={`px-2 py-0.5 rounded text-[10.5px] font-bold inline-block ${
                            isHighlighted ? 'ring-1 ring-[var(--color-primary)] animate-pulse' : ''
                          }`}
                          style={{
                            backgroundColor: 'var(--color-primary-subtle)',
                            color: 'var(--color-primary)',
                          }}
                        >
                          #{set.set_number}
                        </span>
                      </td>

                      {/* Set Name */}
                      <td className="py-2 px-1 sm:px-2 max-w-[220px] sm:max-w-[320px]">
                        <Link
                          href={`${pipelineHref}?set=${set.id}`}
                          onClick={(e) => handleOpenSet(e, set.id)}
                          className="font-bold-12 text-[var(--text-primary)] hover:text-[var(--color-primary)] transition-colors inline-block max-w-full truncate align-middle"
                          title={set.set_name || `Set #${set.set_number}`}
                        >
                          {set.set_name || `Set #${set.set_number}`}
                        </Link>
                      </td>

                      {/* Created By */}
                      <td className="py-2 px-1 sm:px-2 font-medium-12 text-[var(--text-secondary)]">
                        <span className="font-medium-12 text-[var(--text-primary)]">{set.creator_name || 'System'}</span>
                      </td>

                      {/* Date Created */}
                      <td className="py-2 px-1 sm:px-2 font-regular-11 text-[var(--text-muted)] whitespace-nowrap">{createdDate}</td>

                      {/* Total Leads */}
                      <td className="py-2 px-1 sm:px-2 text-center">
                        <span
                          className="px-2 py-0.5 rounded-full text-[10.5px] font-bold inline-block"
                          style={{
                            backgroundColor: stats.total > 0 ? 'var(--bg-app)' : 'transparent',
                            color: stats.total > 0 ? 'var(--text-primary)' : 'var(--text-muted)',
                            border: '1px solid var(--border-subtle)',
                          }}
                        >
                          {stats.total}
                        </span>
                      </td>

                      {/* Breakdown Stats */}
                      <td className="py-2 px-1 sm:px-2">
                        {isYt ? (
                          <div className="flex items-center gap-2 text-[10.5px] whitespace-nowrap">
                            <span className="flex items-center gap-1 font-semibold text-emerald-500" title="Tier A (Podcasts)">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                              A: {stats.tierA}
                            </span>
                            <span className="flex items-center gap-1 font-semibold text-blue-500" title="Tier B (Long Form)">
                              <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                              B: {stats.tierB}
                            </span>
                            <span className="flex items-center gap-1 font-semibold text-amber-500" title="Tier C (Others)">
                              <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                              C: {stats.tierC}
                            </span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2 text-[10.5px] whitespace-nowrap">
                            <span className="text-indigo-400 font-semibold" title="Contacted prospects">
                              Contacted: {stats.contacted}
                            </span>
                            <span className="text-blue-400 font-semibold" title="Meetings booked">
                              Meetings: {stats.meetings}
                            </span>
                            <span className="text-emerald-400 font-semibold" title="Closed deals">
                              Closed: {stats.closed}
                            </span>
                          </div>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-2 px-1 sm:px-2 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link
                            href={`${pipelineHref}?set=${set.id}`}
                            onClick={(e) => handleOpenSet(e, set.id)}
                            className={`group flex items-center gap-1.5 px-2.5 py-1 rounded-[var(--radius-sm)] text-[11px] font-bold transition-all cursor-pointer ${
                              openingSetId === set.id
                                ? 'bg-[var(--color-primary)] text-white shadow-xs pointer-events-none'
                                : 'bg-[var(--color-primary-subtle)] text-[var(--color-primary)] hover:!bg-[var(--color-primary)] hover:!text-white hover:shadow-xs active:scale-95'
                            }`}
                            title="Open Set in Table"
                          >
                            <span>{openingSetId === set.id ? 'Opening...' : 'Open'}</span>
                            <FontAwesomeIcon
                              icon={openingSetId === set.id ? faSpinner : faArrowUpRightFromSquare}
                              className={`w-2.5 h-2.5 transition-transform ${
                                openingSetId === set.id
                                  ? 'animate-spin'
                                  : 'group-hover:translate-x-0.5 group-hover:-translate-y-0.5'
                              }`}
                            />
                          </Link>

                          {/* Info / Edit Set Modal Trigger */}
                          <button
                            type="button"
                            onClick={() => setEditingSet(set)}
                            className="w-6 h-6 flex items-center justify-center rounded-[var(--radius-sm)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                            title={isOwner ? "Edit Set Details & Access" : "View Set Details"}
                          >
                            <FontAwesomeIcon icon={faPen} className="w-2.5 h-2.5" />
                          </button>

                          {/* Delete Set Button (Only for Set Owner, or placeholder to keep alignment) */}
                          {isOwner ? (
                            <button
                              type="button"
                              onClick={() => handleDeleteSet(set.id)}
                              className="w-6 h-6 flex items-center justify-center rounded-[var(--radius-sm)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-muted)] hover:text-red-500 transition-colors cursor-pointer"
                              title="Delete Set"
                            >
                              <FontAwesomeIcon icon={faTrashCan} className="w-2.5 h-2.5" />
                            </button>
                          ) : (
                            <div className="w-6 h-6 flex-none" aria-hidden="true" />
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Set Modal */}
      <CreateSetModal
        isOpen={isCreateModalOpen}
        nextSetNumber={nextSetNumber}
        creatorName={currentUserName}
        onClose={() => setIsCreateModalOpen(false)}
        onSubmit={handleCreateSet}
      />

      {/* Set Details Modal */}
      {editingSet && (
        <SetDetailsModal
          isOpen={!!editingSet}
          set={editingSet}
          leadCount={setMetrics[editingSet.id]?.total || 0}
          currentUserId={currentUserId}
          currentUserName={currentUserName}
          currentUserRole={currentUserRole}
          usersList={editorsList}
          onClose={() => setEditingSet(null)}
          onUpdate={handleUpdateSet}
          onDelete={async (id) => {
            await executeDeleteSet(id);
            setEditingSet(null);
          }}
        />
      )}

      {/* Confirm Modal */}
      <ConfirmModal
        isOpen={confirmModalConfig.isOpen}
        title={confirmModalConfig.title}
        message={confirmModalConfig.message}
        type={confirmModalConfig.type || 'danger'}
        confirmText={confirmModalConfig.confirmText}
        cancelText={confirmModalConfig.cancelText}
        onClose={() => setConfirmModalConfig((prev) => ({ ...prev, isOpen: false }))}
        onConfirm={() => {
          confirmModalConfig.onConfirm?.();
          setConfirmModalConfig((prev) => ({ ...prev, isOpen: false }));
        }}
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
    </div>
  );
}
