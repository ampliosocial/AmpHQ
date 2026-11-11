'use client';

import PageLoader from '@/components/ui/PageLoader';
import React, { useState, useMemo, useEffect, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LeadSet, Guest, UserRole } from '@/types/crm';
import dynamic from 'next/dynamic';
import { deleteLeadSetAction, updateLeadSetAction, createLeadSetAction } from '@/actions/sets';
import { bulkImportGuestsAction } from '@/actions/leads';
import { parseLeadFile } from '@/lib/importers/leadFileImporter';
import { formatDate } from '@/lib/utils';
import { detectDuplicateLeads } from '@/lib/importers/duplicateDetector';
import { useDraggableTable } from '@/hooks/useDraggableTable';
import {
  SFIcon,
  sfMagnifyingglass,
  sfPlus,
  sfArrowRight,
  sfInfoCircle,
  sfTrash,
} from '@/components/icons';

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
    if (!highlightedSetId) return;
    const timer = setTimeout(() => {
      setHighlightedId(highlightedSetId);
      const el = document.getElementById(`set-row-${highlightedSetId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 50);
    return () => clearTimeout(timer);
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
      <div className="w-full">
        <PageLoader />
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
            <SFIcon icon={sfMagnifyingglass} className="w-3.5 h-3.5 text-[var(--text-muted)] mr-2 flex-none" />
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
            className="huly-btn size-sm amp-tone tone-sky flex items-center gap-1.5 px-3 flex-none cursor-pointer"
          >
            <SFIcon icon={sfPlus} className="w-3.5 h-3.5" />
            <span>New Set</span>
          </button>
        </div>
      </div>

      {/* Set cards (compact) */}
      {filteredSets.length === 0 ? (
        <div className="ui-card py-12 px-4 text-center" style={{ fontSize: 13, color: 'var(--text-muted)' }}>
          {searchQuery ? 'No sets match your search.' : 'No sets yet. Use "New Set" to create your first batch.'}
        </div>
      ) : (
        <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {filteredSets.map((set) => {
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
            const isOpening = openingSetId === set.id;
            const total = stats.total || 0;

            const segments = isYt
              ? [
                  { key: 'A', label: 'A', value: stats.tierA, color: '#0ea5e9' },
                  { key: 'B', label: 'B', value: stats.tierB, color: '#6366f1' },
                  { key: 'C', label: 'C', value: stats.tierC, color: '#f59e0b' },
                ]
              : [
                  { key: 'contacted', label: 'Contacted', value: stats.contacted, color: '#3b82f6' },
                  { key: 'meetings', label: 'Meetings', value: stats.meetings, color: '#6366f1' },
                  { key: 'closed', label: 'Closed', value: stats.closed, color: '#16a34a' },
                ];
            const counted = segments.reduce((sum, s) => sum + (s.value || 0), 0);
            const remaining = Math.max(0, total - counted);

            return (
              <div
                key={set.id}
                id={`set-row-${set.id}`}
                className="ui-card ui-press group relative flex flex-col gap-2.5 p-3.5"
                style={isHighlighted ? { boxShadow: '0 0 0 2px var(--blue-300), var(--shadow-card)' } : undefined}
              >
                <div className="flex items-start gap-2.5">
                  <span
                    className="tabular flex-none mt-0.5 px-1.5 rounded-md"
                    style={{ fontSize: 10.5, fontWeight: 650, lineHeight: '18px', background: 'var(--blue-50)', color: 'var(--blue-700)' }}
                  >
                    #{set.set_number}
                  </span>
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`${pipelineHref}?set=${set.id}`}
                      onClick={(e) => handleOpenSet(e, set.id)}
                      className="block truncate hover:text-[var(--color-primary)] transition-colors"
                      style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-primary)', lineHeight: '18px' }}
                      title={set.set_name || `Set #${set.set_number}`}
                    >
                      {set.set_name || `Set #${set.set_number}`}
                    </Link>
                    <div className="truncate mt-0.5" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      {set.creator_name || 'System'} · {createdDate}
                    </div>
                  </div>
                  <div className="flex items-center gap-0.5 flex-none -mr-1 -mt-0.5">
                    <button
                      type="button"
                      onClick={() => setEditingSet(set)}
                      className="w-6 h-6 flex items-center justify-center rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
                      title={isOwner ? 'Edit Set Details & Access' : 'View Set Details'}
                    >
                      <SFIcon icon={sfInfoCircle} className="w-3.5 h-3.5" />
                    </button>
                    {isOwner && (
                      <button
                        type="button"
                        onClick={() => handleDeleteSet(set.id)}
                        className="w-6 h-6 flex items-center justify-center rounded-md text-[var(--text-muted)] hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                        title="Delete Set"
                      >
                        <SFIcon icon={sfTrash} className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Breakdown: one slim stacked bar + a quiet legend */}
                <div>
                  <div
                    className="flex h-1.5 w-full overflow-hidden rounded-full"
                    style={{ background: 'var(--bg-subtle)' }}
                    aria-hidden
                  >
                    {total > 0 &&
                      segments.map((s) =>
                        s.value > 0 ? (
                          <span key={s.key} style={{ width: `${(s.value / total) * 100}%`, background: s.color }} />
                        ) : null
                      )}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 mt-1.5" style={{ fontSize: 11 }}>
                    {segments.map((s) => (
                      <span
                        key={s.key}
                        className="inline-flex items-center gap-1 tabular"
                        style={{ color: s.value > 0 ? 'var(--text-secondary)' : 'var(--text-muted)' }}
                        title={isYt ? `Tier ${s.label}` : s.label}
                      >
                        <i className="w-1.5 h-1.5 rounded-full inline-block" style={{ background: s.value > 0 ? s.color : '#cbd5e1' }} />
                        {s.label} {s.value}
                      </span>
                    ))}
                    {isYt && remaining > 0 && (
                      <span className="tabular" style={{ color: 'var(--text-muted)' }}>· {remaining} to classify</span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between mt-auto pt-0.5">
                  <span className="tabular" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                    <b style={{ fontSize: 13, fontWeight: 650, color: total > 0 ? 'var(--text-primary)' : 'var(--text-muted)' }}>
                      {total.toLocaleString('en-US')}
                    </b>{' '}
                    {total === 1 ? 'lead' : 'leads'}
                  </span>
                  <Link
                    href={`${pipelineHref}?set=${set.id}`}
                    onClick={(e) => handleOpenSet(e, set.id)}
                    className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 transition-colors ${isOpening ? 'pointer-events-none opacity-60' : 'hover:bg-[var(--blue-50)]'}`}
                    style={{ fontSize: 12, fontWeight: 600, color: 'var(--blue-600)' }}
                    title="Open Set in Table"
                  >
                    {isOpening ? 'Opening…' : 'Open'}
                    <SFIcon icon={sfArrowRight} className="w-3 h-3 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}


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
