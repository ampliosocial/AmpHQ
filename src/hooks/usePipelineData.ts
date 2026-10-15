'use client';

import React, { useState, useEffect, useTransition, useMemo, useRef, useSyncExternalStore, useCallback } from 'react';
import { Guest, LeadSet, UserRole } from '@/types/crm';
import {
  createGuestAction,
  updateGuestAction,
  deleteGuestAction,
  bulkDeleteGuestsAction,
  bulkImportGuestsAction,
} from '@/actions/leads';
import {
  createLeadSetAction,
  updateLeadSetAction,
  deleteLeadSetAction,
} from '@/actions/sets';
import { ConfirmModalAction } from '@/components/common/ConfirmModal';
import {
  buildPipelineExportData,
  exportToCSVFile,
} from '@/lib/exporters/pipelineExporter';
import { EMAIL_SEQUENCE_STEPS, LINKEDIN_SEQUENCE_STEPS } from '@/lib/constants';
import { detectDuplicateLeads } from '@/lib/importers/duplicateDetector';

export const PIPELINE_PAGE_SIZE = 20;

export interface UsePipelineOptions {
  initialGuests: Guest[];
  initialSets?: LeadSet[];
  currentUserRole?: UserRole;
  isEditorPipeline?: boolean;
  pipelineType?: 'lead' | 'yt_sorting' | 'client_lead';
  currentUserName?: string;
  currentUserId?: string;
  initialSetId?: string;
}

export function usePipelineData({
  initialGuests,
  initialSets = [],
  currentUserRole = 'agency_owner',
  isEditorPipeline = false,
  pipelineType = 'lead',
  currentUserName,
  currentUserId,
  initialSetId,
}: UsePipelineOptions) {
  const isActualEditor = currentUserRole === 'editor' || currentUserRole === 'manager' || currentUserRole === 'client';
  const isYtSorting = pipelineType === 'yt_sorting';
  const isEditorView = !isYtSorting && (isActualEditor || isEditorPipeline);

  const storageKey = isEditorView
    ? 'amphq_editor_selected_set_id'
    : pipelineType === 'yt_sorting'
      ? 'amphq_yt_sorting_selected_set_id'
      : pipelineType === 'client_lead'
        ? 'amphq_client_selected_set_id'
        : 'amphq_selected_set_id';

  const [guests, setGuests] = useState<Guest[]>(initialGuests);
  const [prevInitialGuests, setPrevInitialGuests] = useState<Guest[]>(initialGuests);
  if (initialGuests !== prevInitialGuests) {
    setPrevInitialGuests(initialGuests);
    if (guests.length === 0) {
      setGuests(initialGuests);
    } else {
      const initialMap = new Map(initialGuests.map((g) => [g.id, g]));
      const updated = guests.map((g) => {
        const serverGuest = initialMap.get(g.id);
        return serverGuest
          ? {
              ...serverGuest,
              ...g,
              potential: serverGuest.potential,
              status: serverGuest.status,
              linkedin_status: serverGuest.linkedin_status,
              touches: serverGuest.touches,
              linkedin_touches: serverGuest.linkedin_touches,
              icp_tier: serverGuest.icp_tier,
              outreach_channel: serverGuest.outreach_channel,
              assigned_to: serverGuest.assigned_to,
              assigned_name: serverGuest.assigned_name,
              notes: serverGuest.notes,
              episode_link: serverGuest.episode_link,
              raw_data: serverGuest.raw_data,
            }
          : g;
      });
      const existingIds = new Set(guests.map((g) => g.id));
      const newlyAdded = initialGuests.filter((g) => !existingIds.has(g.id));
      setGuests(newlyAdded.length > 0 ? [...newlyAdded, ...updated] : updated);
    }
  }

  const [sets, setSets] = useState<LeadSet[]>(initialSets);
  const [prevInitialSets, setPrevInitialSets] = useState<LeadSet[]>(initialSets);
  if (initialSets !== prevInitialSets) {
    setPrevInitialSets(initialSets);
    setSets(initialSets);
  }

  const subscribeToStorage = useCallback((callback: () => void) => {
    window.addEventListener('storage', callback);
    window.addEventListener('amphq_storage_change', callback);
    window.addEventListener('popstate', callback);
    return () => {
      window.removeEventListener('storage', callback);
      window.removeEventListener('amphq_storage_change', callback);
      window.removeEventListener('popstate', callback);
    };
  }, []);

  const getClientSnapshot = useCallback(() => {
    try {
      if (typeof window !== 'undefined') {
        const urlParams = new URLSearchParams(window.location.search);
        const setFromUrl = urlParams.get('set');
        if (setFromUrl) {
          return setFromUrl;
        }
      }
      return localStorage.getItem(storageKey) || 'all';
    } catch {
      return 'all';
    }
  }, [storageKey]);

  const getServerSnapshot = useCallback(() => initialSetId || 'all', [initialSetId]);

  const storedSetId = useSyncExternalStore(
    subscribeToStorage,
    getClientSnapshot,
    getServerSnapshot
  );

  const [localSelectedSetId, setLocalSelectedSetId] = useState<string | null>(initialSetId ?? null);
  const [prevInitialSetId, setPrevInitialSetId] = useState<string | undefined>(initialSetId);
  if (initialSetId !== prevInitialSetId) {
    setPrevInitialSetId(initialSetId);
    setLocalSelectedSetId(initialSetId ?? null);
  }

  const selectedSetId = localSelectedSetId !== null ? localSelectedSetId : storedSetId;

  // Set-level Access Control
  const isOwnerOfSet = useCallback(
    (setObj?: LeadSet | null): boolean => {
      if (!setObj) return false;
      return (
        (Boolean(setObj.created_by && currentUserId) && setObj.created_by === currentUserId) ||
        (Boolean(currentUserName && setObj.creator_name) && Boolean(currentUserName) && setObj.creator_name?.trim().toLowerCase() === currentUserName?.trim().toLowerCase())
      );
    },
    [currentUserId, currentUserName]
  );

  const canEditSet = useCallback(
    (setObj?: LeadSet | null): boolean => {
      if (!setObj) return true;
      if (isOwnerOfSet(setObj)) return true;
      return Boolean(currentUserId && setObj.allowed_user_ids?.includes(currentUserId));
    },
    [isOwnerOfSet, currentUserId]
  );

  const canEditLead = useCallback(
    (lead?: Guest | null): boolean => {
      if (!lead) return false;
      if (!lead.set_id) return true;
      const parentSet = sets.find((s) => s.id === lead.set_id);
      return canEditSet(parentSet);
    },
    [sets, canEditSet]
  );

  const selectedSet = useMemo(() => {
    return sets.find((s) => s.id === selectedSetId) || null;
  }, [sets, selectedSetId]);

  // Sync active set name to localStorage for DashboardNavbar display
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      let resolvedName = '';
      if (selectedSet) {
        resolvedName = selectedSet.set_name || `Set #${selectedSet.set_number}`;
      }
      const nameKey = `${storageKey}_name`;
      if (resolvedName) {
        localStorage.setItem(nameKey, resolvedName);
      } else {
        localStorage.removeItem(nameKey);
      }
      window.dispatchEvent(new Event('amphq_storage_change'));
    } catch {
      // Ignore
    }
  }, [selectedSetId, selectedSet, storageKey]);

  const canEditSelectedSet = useMemo(() => {
    if (selectedSetId === 'all' || selectedSetId === 'unassigned') return true;
    return canEditSet(selectedSet);
  }, [selectedSetId, selectedSet, canEditSet]);

  const isOwnerOfSelectedSet = useMemo(() => {
    if (selectedSetId === 'all' || selectedSetId === 'unassigned') return false;
    return isOwnerOfSet(selectedSet);
  }, [selectedSetId, selectedSet, isOwnerOfSet]);

  const isReadOnlyEditorTable = (!isActualEditor && isEditorPipeline) || !canEditSelectedSet;
  const canManageLeads = !isActualEditor && !isEditorPipeline && canEditSelectedSet;

  const [activeTab, setActiveTab] = useState<string>(isEditorView ? 'sample' : 'all');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [icpFilter, setIcpFilter] = useState('all');
  const [potentialFilter, setPotentialFilter] = useState('all');
  const [tierFilter, setTierFilter] = useState('all');
  const [subCountSort, setSubCountSort] = useState<'original' | 'asc' | 'desc'>('original');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [isPending, startTransition] = useTransition();

  const handleToggleSubCountSort = useCallback(() => {
    setSubCountSort((prev) => {
      if (prev === 'original') return 'asc';
      if (prev === 'asc') return 'desc';
      return 'original';
    });
    setCurrentPage(1);
  }, []);

  const handleSelectSet = useCallback((newSetId: string) => {
    startTransition(() => {
      setLocalSelectedSetId(newSetId);
    });
    try {
      localStorage.setItem(storageKey, newSetId);
      window.dispatchEvent(new Event('amphq_storage_change'));
    } catch {
      // Ignore
    }
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (newSetId === 'all') {
        url.searchParams.delete('set');
      } else {
        url.searchParams.set('set', newSetId);
      }
      window.history.replaceState({}, '', url.toString());
    }
  }, [storageKey, startTransition]);

  // Sync initialSetId to localStorage and window storage events
  useEffect(() => {
    if (initialSetId) {
      try {
        localStorage.setItem(storageKey, initialSetId);
        window.dispatchEvent(new Event('amphq_storage_change'));
      } catch {
        // Ignore
      }
    }
  }, [initialSetId, storageKey]);

  // Handle browser back/forward navigation
  useEffect(() => {
    const handlePopState = () => {
      const urlParams = new URLSearchParams(window.location.search);
      const setFromUrl = urlParams.get('set');
      if (setFromUrl) {
        startTransition(() => {
          setLocalSelectedSetId(setFromUrl);
        });
      } else {
        const stored = localStorage.getItem(storageKey) || 'all';
        startTransition(() => {
          setLocalSelectedSetId(stored);
        });
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [storageKey, startTransition]);

  // Fallback protection: if selectedSetId is not 'all' or 'unassigned', ensure it exists in sets.
  // If it does not exist (e.g. stale localStorage ID or deleted set), reset to 'all' so view is not empty.
  useEffect(() => {
    if (sets.length > 0 && selectedSetId !== 'all' && selectedSetId !== 'unassigned') {
      const exists = sets.some((s) => s.id === selectedSetId);
      if (!exists) {
        handleSelectSet('all');
      }
    }
  }, [sets, selectedSetId, handleSelectSet]);

  const [loadingOperation, setLoadingOperation] = useState<{
    type: 'import' | 'delete' | 'create_set';
    message: string;
  } | null>(null);

  const [toast, setToast] = useState<{
    id: string;
    message: string;
    type?: 'success' | 'info' | 'danger';
    isExiting?: boolean;
  } | null>(null);
  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastExitTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismissToast = () => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    if (toastExitTimeoutRef.current) clearTimeout(toastExitTimeoutRef.current);
    setToast((prev) => (prev ? { ...prev, isExiting: true } : null));
    toastExitTimeoutRef.current = setTimeout(() => {
      setToast(null);
    }, 280);
  };

  const showToast = (message: string, type: 'success' | 'info' | 'danger' = 'success') => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    if (toastExitTimeoutRef.current) clearTimeout(toastExitTimeoutRef.current);
    const id = Date.now().toString();
    setToast({ id, message, type, isExiting: false });
    toastTimeoutRef.current = setTimeout(() => {
      dismissToast();
    }, 4000);
  };

  const handleTabChange = (newTab: string) => {
    startTransition(() => {
      setActiveTab(newTab);
    });
  };

  // Modal alert/confirmation dialog state
  const [confirmModalConfig, setConfirmModalConfig] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    type?: 'danger' | 'warning' | 'info' | 'success';
    confirmText?: string;
    cancelText?: string;
    onConfirm?: () => void;
    actions?: ConfirmModalAction[];
  }>({
    isOpen: false,
    title: '',
    message: '',
  });

  const showAlert = (title: string, message: string, type: 'danger' | 'warning' | 'info' | 'success' = 'danger') => {
    setConfirmModalConfig({
      isOpen: true,
      title,
      message,
      type,
      cancelText: 'Dismiss',
    });
  };

  // Duplicate leads confirmation modal state for imports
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
    onConfirmYes: () => {},
    onConfirmNo: () => {},
  });

  const PAGE_SIZE = PIPELINE_PAGE_SIZE;

  const baseVisibleGuests = useMemo(() => {
    if (isEditorView) {
      return guests.filter((g) => g.outreach_channel === 'sample');
    }
    return guests;
  }, [guests, isEditorView]);

  const filteredGuests = useMemo(() => {
    const filtered = baseVisibleGuests.filter((guest: Guest) => {
      if (selectedSetId !== 'all') {
        if (selectedSetId === 'unassigned') {
          if (guest.set_id) return false;
        } else if (guest.set_id !== selectedSetId) {
          return false;
        }
      }
      if (!isYtSorting && activeTab !== 'all' && guest.outreach_channel !== activeTab) {
        return false;
      }
      if (!isYtSorting && statusFilter !== 'all') {
        const effectiveStatus = guest.client_status || guest.status;
        if (effectiveStatus !== statusFilter) {
          return false;
        }
      }
      if (!isYtSorting && icpFilter !== 'all' && guest.icp_tier !== icpFilter) {
        return false;
      }
      if (isYtSorting && potentialFilter !== 'all' && (guest.potential || 'unmapped') !== potentialFilter) {
        return false;
      }
      if (isYtSorting && tierFilter !== 'all') {
        const guestTier = guest.yt_classification?.tier;
        if (tierFilter === 'unclassified') {
          if (guest.yt_classification && guestTier) {
            return false;
          }
        } else if (guestTier !== tierFilter) {
          return false;
        }
      }
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesName = guest.name.toLowerCase().includes(query);
        const matchesCompany = guest.company?.toLowerCase().includes(query);
        const matchesRole = guest.role?.toLowerCase().includes(query);
        const matchesEmail = guest.email?.toLowerCase().includes(query);
        const matchesNotes = guest.notes?.toLowerCase().includes(query);
        const matchesSet = guest.set_name?.toLowerCase().includes(query);
        if (!matchesName && !matchesCompany && !matchesRole && !matchesEmail && !matchesNotes && !matchesSet) {
          return false;
        }
      }
      return true;
    });

    if (isYtSorting && subCountSort !== 'original') {
      const getSubs = (g: Guest): number => {
        let subs = g.yt_classification?.subscribers;
        if (subs === undefined || subs === null) {
          const rawSub = g.raw_data?.['Sub Count'] ?? g.raw_data?.['sub count'] ?? g.raw_data?.['Subscribers'];
          if (rawSub) {
            const cleaned = String(rawSub).replace(/,/g, '').trim();
            const parsed = parseFloat(cleaned);
            if (!isNaN(parsed)) subs = parsed;
          }
        }
        return subs ?? -1;
      };

      return [...filtered].sort((a, b) => {
        const subA = getSubs(a);
        const subB = getSubs(b);
        if (subCountSort === 'asc') {
          return subA - subB;
        } else {
          return subB - subA;
        }
      });
    }

    return filtered;
  }, [baseVisibleGuests, selectedSetId, activeTab, statusFilter, icpFilter, potentialFilter, tierFilter, isYtSorting, searchQuery, subCountSort]);

  // Reset current page when filters change
  const [filterSignature, setFilterSignature] = useState(() => `${selectedSetId}|${activeTab}|${statusFilter}|${icpFilter}|${potentialFilter}|${tierFilter}|${searchQuery}|${subCountSort}`);
  const currentFilterSignature = `${selectedSetId}|${activeTab}|${statusFilter}|${icpFilter}|${potentialFilter}|${tierFilter}|${searchQuery}|${subCountSort}`;
  if (currentFilterSignature !== filterSignature) {
    setFilterSignature(currentFilterSignature);
    setCurrentPage(1);
  }

  const totalPages = Math.ceil(filteredGuests.length / PAGE_SIZE) || 1;
  const paginatedGuests = useMemo(() => {
    const startIndex = (currentPage - 1) * PAGE_SIZE;
    return filteredGuests.slice(startIndex, startIndex + PAGE_SIZE);
  }, [filteredGuests, currentPage, PAGE_SIZE]);

  const nextSetNumber = useMemo(() => {
    if (sets.length === 0) return 1;
    const maxNum = Math.max(...sets.map((s) => s.set_number || 0));
    return maxNum + 1;
  }, [sets]);

  const executeDeleteSet = (setId: string, deleteLeadsAlso: boolean) => {
    const targetSet = sets.find((s) => s.id === setId);
    const setName = targetSet?.set_name || 'set';
    const setLeads = guests.filter((g) => g.set_id === setId);
    const lockedLeads = setLeads.filter((g) => g.status === 'ongoing' || g.status === 'edited');

    setLoadingOperation({
      type: 'delete',
      message: deleteLeadsAlso ? `Deleting set "${setName}" and associated leads...` : `Deleting set "${setName}"...`,
    });

    startTransition(async () => {
      try {
        const res = await deleteLeadSetAction(setId, deleteLeadsAlso);
        if (res.success) {
          setSets((prev) => prev.filter((s) => s.id !== setId));
          if (deleteLeadsAlso) {
            setGuests((prev) =>
              prev
                .filter((g) => {
                  if (g.set_id !== setId) return true;
                  return g.status === 'ongoing' || g.status === 'edited';
                })
                .map((g) =>
                  g.set_id === setId
                    ? { ...g, set_id: null, set_name: '', set_number: null }
                    : g
                )
            );
            if (lockedLeads.length > 0) {
              showAlert(
                'Protected Leads Unassigned',
                `The lead set was deleted. ${lockedLeads.length} lead(s) with "ongoing" or "edited" status were protected from deletion and moved to unassigned.`,
                'info'
              );
            }
          } else {
            setGuests((prev) =>
              prev.map((g) => (g.set_id === setId ? { ...g, set_id: null, set_name: '', set_number: null } : g))
            );
          }
          handleSelectSet('all');
          showToast(`Set "${setName}" deleted successfully.`, 'info');
        } else {
          showAlert('Delete Set Failed', res.error || 'Failed to delete lead set.');
        }
      } finally {
        setLoadingOperation(null);
      }
    });
  };

  const handleDeleteSet = async (setId: string) => {
    const targetSet = sets.find((s) => s.id === setId);
    if (!targetSet) return;

    const setLeads = guests.filter((g) => g.set_id === setId);
    const lockedLeads = setLeads.filter((g) => g.status === 'ongoing' || g.status === 'edited');

    let extraNote = '';
    if (lockedLeads.length > 0) {
      extraNote = ` Note: ${lockedLeads.length} lead(s) with ongoing or edited status cannot be deleted and will be kept as unassigned.`;
    }

    setConfirmModalConfig({
      isOpen: true,
      title: `Delete Set "${targetSet.set_name}"`,
      message: `Are you sure you want to delete this set and all its associated leads? This action cannot be undone.${extraNote}`,
      type: 'danger',
      confirmText: 'Delete Set & Leads',
      cancelText: 'Cancel',
      onConfirm: () => executeDeleteSet(setId, true),
    });
  };

  const handleUpdateSet = async (
    setId: string,
    updates: { setName?: string; creatorName?: string; allowedUserIds?: string[] }
  ) => {
    startTransition(async () => {
      const res = await updateLeadSetAction(setId, updates);
      if (res.success && res.data) {
        const updated = res.data as LeadSet;
        setSets((prev) => prev.map((s) => (s.id === setId ? updated : s)));
        if (updates.setName) {
          setGuests((prev) =>
            prev.map((g) => (g.set_id === setId ? { ...g, set_name: updates.setName! } : g))
          );
        }
        showToast(`Set "${updated.set_name}" updated successfully.`, 'success');
      } else {
        showAlert('Set Update Failed', res.error || 'Failed to update lead set.');
      }
    });
  };

  const handleAddLead = async (formData: Record<string, unknown>) => {
    if (selectedSetId !== 'all' && selectedSetId !== 'unassigned') {
      const parentSet = sets.find((s) => s.id === selectedSetId);
      if (parentSet && !canEditSet(parentSet)) {
        showAlert('Permission Denied', 'You do not have permission to add leads to this Set.', 'warning');
        return;
      }
    }

    startTransition(async () => {
      const res = await createGuestAction(formData as Partial<Guest>, pipelineType);
      if (res.success && res.data) {
        const newLead = res.data as Guest;
        setGuests((prev) => [newLead, ...prev]);

        if (newLead.set_id) {
          const nowIso = new Date().toISOString();
          setSets((prev) =>
            prev.map((s) => (s.id === newLead.set_id ? { ...s, updated_at: nowIso } : s))
          );
        }
        showToast(`Lead "${newLead.name}" added successfully!`, 'success');
      }
    });
  };

  const executeFieldUpdate = (
    guestId: string,
    field: keyof Guest,
    value: unknown,
    resetTouches: boolean = false
  ) => {
    const currentGuest = guests.find((g) => g.id === guestId);

    const SYNC_STATUSES = ['converted', 'rejected', 'meeting'];
    const shouldSyncStatus =
      !isEditorView &&
      typeof value === 'string' &&
      SYNC_STATUSES.includes(value) &&
      (field === 'status' || field === 'linkedin_status');

    const patchPayload: Partial<Guest> = shouldSyncStatus
      ? { status: value, linkedin_status: value }
      : { [field]: value };

    const nowIso = new Date().toISOString();

    if (resetTouches) {
      if (field === 'status') {
        patchPayload.touches = [];
      } else if (field === 'linkedin_status') {
        patchPayload.linkedin_touches = [];
      }
    } else if (!isEditorView && value === 'sent') {
      if (field === 'status') {
        const existingTouches = currentGuest?.touches || [];
        if (!existingTouches[0] || existingTouches[0].trim().length === 0) {
          patchPayload.touches = [nowIso, ...existingTouches.slice(1)];
        }
      } else if (field === 'linkedin_status') {
        const existingLiTouches = currentGuest?.linkedin_touches || [];
        if (!existingLiTouches[0] || existingLiTouches[0].trim().length === 0) {
          patchPayload.linkedin_touches = [nowIso, ...existingLiTouches.slice(1)];
        }
      }
    }

    setGuests((prev) =>
      prev.map((g) => (g.id === guestId ? { ...g, ...patchPayload } : g))
    );

    if (currentGuest?.set_id) {
      setSets((prev) =>
        prev.map((s) => (s.id === currentGuest.set_id ? { ...s, updated_at: nowIso } : s))
      );
    }

    startTransition(async () => {
      await updateGuestAction(guestId, patchPayload);
    });
  };

  const handleUpdateField = async (
    guestId: string,
    field: keyof Guest,
    value: unknown
  ) => {
    const currentGuest = guests.find((g) => g.id === guestId);

    if (currentGuest?.set_id) {
      const parentSet = sets.find((s) => s.id === currentGuest.set_id);
      if (parentSet && !canEditSet(parentSet)) {
        showAlert('Permission Denied', 'You do not have permission to modify leads in this Set.', 'warning');
        return;
      }
    }

    if (
      field === 'outreach_channel' &&
      value !== 'sample' &&
      (currentGuest?.status === 'ongoing' || currentGuest?.status === 'edited')
    ) {
      showAlert(
        'Strategy Locked',
        `The strategy status for "${currentGuest?.name || 'this lead'}" cannot be changed from "Sample edit" because its client edit status is currently ${currentGuest.status}.`,
        'warning'
      );
      return;
    }

    if (
      !isEditorView &&
      value === 'new' &&
      (field === 'status' || field === 'linkedin_status')
    ) {
      const currentStatus = field === 'status' ? currentGuest?.status : currentGuest?.linkedin_status;
      const channelName = field === 'status' ? 'Mail Status' : 'LinkedIn Status';
      const touchesCount =
        field === 'status'
          ? (currentGuest?.touches || []).filter((t) => t && t.trim().length > 0).length
          : (currentGuest?.linkedin_touches || []).filter((t) => t && t.trim().length > 0).length;

      if ((currentStatus && currentStatus !== 'new') || touchesCount > 0) {
        setConfirmModalConfig({
          isOpen: true,
          title: `Reset ${channelName} to New?`,
          message: `Changing ${channelName} back to "New" for "${currentGuest?.name || 'this lead'}" will clear all logged ${channelName === 'Mail Status' ? 'email' : 'LinkedIn'} follow-up touches and reset sequence progress.`,
          type: 'warning',
          confirmText: 'Yes, Reset Status & Follow-ups',
          cancelText: 'Cancel',
          onConfirm: () => executeFieldUpdate(guestId, field, value, true),
        });
        return;
      }
    }

    executeFieldUpdate(guestId, field, value, false);
  };

  const executeDeleteLead = (guestId: string) => {
    const targetGuest = guests.find((g) => g.id === guestId);
    if (targetGuest?.set_id) {
      const parentSet = sets.find((s) => s.id === targetGuest.set_id);
      if (parentSet && !canEditSet(parentSet)) {
        showAlert('Permission Denied', 'You do not have permission to delete leads in this Set.', 'warning');
        return;
      }
    }

    if (targetGuest && (targetGuest.status === 'ongoing' || targetGuest.status === 'edited')) {
      showAlert(
        'Cannot Delete Lead',
        `"${targetGuest.name || 'This lead'}" cannot be deleted because its client edit status is currently ${targetGuest.status}.`,
        'warning'
      );
      return;
    }

    // Safety guard: If deleting an individual POC (person) record and this record is the ONLY
    // entry remaining for this company in this set, do NOT delete the company!
    // Instead, convert the record to a pure company master record by clearing person-specific fields.
    const coKey = targetGuest?.company?.trim() ? targetGuest.company.trim().toLowerCase() : '';
    const isPersonRecord = Boolean(
      targetGuest?.name &&
      targetGuest?.company &&
      targetGuest.name.trim().toLowerCase() !== targetGuest.company.trim().toLowerCase()
    );

    const sameCompanyRecords = coKey
      ? guests.filter((g) => (g.company || '').trim().toLowerCase() === coKey && g.id !== guestId)
      : [];

    if (isPersonRecord && sameCompanyRecords.length === 0 && targetGuest?.company) {
      // Revert this record into a pure company master record
      const cleanedCompanyLead: Partial<Guest> = {
        name: targetGuest.company,
        email: '',
        role: '',
        linkedin: '',
      };

      setGuests((prev) =>
        prev.map((g) => (g.id === guestId ? { ...g, ...cleanedCompanyLead } : g))
      );
      setSelectedIds((prev) => prev.filter((id) => id !== guestId));

      startTransition(async () => {
        await updateGuestAction(guestId, cleanedCompanyLead);
        showToast(`Removed POC "${targetGuest.name}". Company "${targetGuest.company}" was preserved.`, 'info');
      });
      return;
    }

    setGuests((prev) => prev.filter((g) => g.id !== guestId));
    setSelectedIds((prev) => prev.filter((id) => id !== guestId));

    if (targetGuest?.set_id) {
      const nowIso = new Date().toISOString();
      setSets((prev) =>
        prev.map((s) => (s.id === targetGuest.set_id ? { ...s, updated_at: nowIso } : s))
      );
    }

    startTransition(async () => {
      await deleteGuestAction(guestId);
      showToast(`Lead "${targetGuest?.name || 'Lead'}" deleted.`, 'info');
    });
  };

  const handleDelete = (guestId: string) => {
    const target = guests.find((g) => g.id === guestId);
    if (target && (target.status === 'ongoing' || target.status === 'edited')) {
      showAlert(
        'Cannot Delete Lead',
        `"${target.name || 'This lead'}" cannot be deleted because its client edit status is currently ${target.status}.`,
        'warning'
      );
      return;
    }

    setConfirmModalConfig({
      isOpen: true,
      title: 'Remove Lead',
      message: `Are you sure you want to delete ${target?.name ? `"${target.name}"` : 'this lead'}? This action cannot be undone.`,
      type: 'danger',
      confirmText: 'Delete Lead',
      cancelText: 'Cancel',
      onConfirm: () => executeDeleteLead(guestId),
    });
  };

  const executeBulkDelete = (idsToDelete: string[]) => {
    const eligibleToDelete = guests.filter(
      (g) => idsToDelete.includes(g.id) && g.status !== 'ongoing' && g.status !== 'edited'
    );
    const eligibleIds = eligibleToDelete.map((g) => g.id);

    if (eligibleIds.length === 0) {
      showAlert(
        'Cannot Delete Selected Leads',
        'None of the selected leads could be deleted because their client edit status is currently ongoing or edited.',
        'warning'
      );
      return;
    }

    const lockedCount = idsToDelete.length - eligibleIds.length;

    setGuests((prev) => prev.filter((g) => !eligibleIds.includes(g.id)));
    setSelectedIds([]);

    const affectedSetIds = Array.from(new Set(eligibleToDelete.map((g) => g.set_id).filter(Boolean)));
    if (affectedSetIds.length > 0) {
      const nowIso = new Date().toISOString();
      setSets((prev) =>
        prev.map((s) => (affectedSetIds.includes(s.id) ? { ...s, updated_at: nowIso } : s))
      );
    }

    setLoadingOperation({
      type: 'delete',
      message: `Deleting ${eligibleIds.length} lead(s)...`,
    });

    startTransition(async () => {
      try {
        const res = await bulkDeleteGuestsAction(eligibleIds);
        if (!res.success) {
          showAlert('Bulk Delete Error', res.error || 'Failed to delete selected leads.');
        } else {
          showToast(`Successfully deleted ${eligibleIds.length} lead(s).`, 'info');
          if (lockedCount > 0) {
            showAlert(
              'Bulk Delete Partial Success',
              `Successfully deleted ${eligibleIds.length} lead(s). ${lockedCount} lead(s) were protected and not deleted because their edit status is ongoing or edited.`,
              'info'
            );
          }
        }
      } finally {
        setLoadingOperation(null);
      }
    });
  };

  const handleBulkDelete = () => {
    if (selectedIds.length === 0) return;

    const selectedGuests = guests.filter((g) => selectedIds.includes(g.id));
    const lockedLeads = selectedGuests.filter((g) => g.status === 'ongoing' || g.status === 'edited');

    if (lockedLeads.length === selectedGuests.length) {
      showAlert(
        'Cannot Delete Leads',
        'All selected leads cannot be deleted because their client edit status is currently ongoing or edited.',
        'warning'
      );
      return;
    }

    let warningNote = '';
    if (lockedLeads.length > 0) {
      warningNote = ` Note: ${lockedLeads.length} lead(s) with ongoing or edited status will be safely skipped.`;
    }

    setConfirmModalConfig({
      isOpen: true,
      title: 'Bulk Delete Leads',
      message: `Are you sure you want to permanently delete ${selectedGuests.length - lockedLeads.length} selected lead(s)?${warningNote} This action cannot be undone.`,
      type: 'danger',
      confirmText: `Delete ${selectedGuests.length - lockedLeads.length} Leads`,
      cancelText: 'Cancel',
      onConfirm: () => executeBulkDelete([...selectedIds]),
    });
  };

  const isAllFilteredSelected =
    filteredGuests.length > 0 && filteredGuests.every((g) => selectedIds.includes(g.id));
  const isSomeFilteredSelected =
    filteredGuests.length > 0 &&
    filteredGuests.some((g) => selectedIds.includes(g.id)) &&
    !isAllFilteredSelected;

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      const allFilteredIds = filteredGuests.map((g) => g.id);
      setSelectedIds((prev) => Array.from(new Set([...prev, ...allFilteredIds])));
    } else {
      const filteredIdSet = new Set(filteredGuests.map((g) => g.id));
      setSelectedIds((prev) => prev.filter((id) => !filteredIdSet.has(id)));
    }
  };

  const lastSelectedIdRef = useRef<string | null>(null);

  const handleClearSelection = () => {
    setSelectedIds([]);
    lastSelectedIdRef.current = null;
  };

  const handleSelectOne = (id: string, isShiftKey = false) => {
    setSelectedIds((prev) => {
      // If Shift key is pressed and we have a previous anchor row in current view
      if (isShiftKey && lastSelectedIdRef.current && lastSelectedIdRef.current !== id) {
        const lastIdx = paginatedGuests.findIndex((g) => g.id === lastSelectedIdRef.current);
        const currentIdx = paginatedGuests.findIndex((g) => g.id === id);

        if (lastIdx !== -1 && currentIdx !== -1) {
          const start = Math.min(lastIdx, currentIdx);
          const end = Math.max(lastIdx, currentIdx);
          const rangeIds = paginatedGuests.slice(start, end + 1).map((g) => g.id);

          // Add all range IDs to selection
          const nextSet = new Set([...prev, ...rangeIds]);
          return Array.from(nextSet);
        }
      }

      // Normal toggle
      const isCurrentlySelected = prev.includes(id);
      if (isCurrentlySelected) {
        lastSelectedIdRef.current = null;
        return prev.filter((i) => i !== id);
      } else {
        lastSelectedIdRef.current = id;
        return [...prev, id];
      }
    });
  };

  const executeImport = async (
    leadsToImport: Partial<Guest>[],
    setInfo?: { setId?: string; setName?: string; setNumber?: number }
  ) => {
    if (leadsToImport.length === 0) {
      showToast('No leads to import.', 'info');
      return;
    }

    setLoadingOperation({
      type: 'import',
      message: `Importing ${leadsToImport.length} leads${setInfo?.setName ? ` into "${setInfo.setName}"` : ''}...`,
    });

    try {
      const res = await bulkImportGuestsAction(leadsToImport, setInfo, pipelineType);
      if (res.success) {
        if (res.data && res.data.length > 0) {
          setGuests((prev) => [...(res.data as Guest[]), ...prev]);
        } else {
          const newGuests: Guest[] = leadsToImport.map((pl, idx) => ({
            id: 'import-' + Date.now() + '-' + idx,
            agency_id: '',
            name: pl.name || '',
            company: pl.company || '',
            website: pl.website || '',
            youtube: pl.youtube || '',
            linkedin: pl.linkedin || '',
            email: pl.email || '',
            episode: pl.episode || '',
            episode_link: pl.episode_link || '',
            confidence: pl.confidence || 'Medium',
            icp_tier: pl.icp_tier || 'unmapped',
            outreach_channel: pl.outreach_channel || 'unmapped',
            role: pl.role || '',
            status: 'new',
            potential: pl.potential || 'unmapped',
            touches: [],
            notes: pl.notes || '',
            raw_data: pl.raw_data,
            set_id: setInfo?.setId || null,
            set_name: setInfo?.setName || '',
            set_number: setInfo?.setNumber || null,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          }));
          setGuests((prev) => [...newGuests, ...prev]);
        }
        if (setInfo?.setId) {
          const nowIso = res.updatedSetTime || new Date().toISOString();
          setSets((prev) =>
            prev.map((s) => (s.id === setInfo.setId ? { ...s, updated_at: nowIso } : s))
          );
        }
        showToast(`Imported ${leadsToImport.length} lead(s) successfully!`, 'success');
      } else {
        showAlert('Import Error', res.error || 'Failed to import leads. Please verify your file format.');
      }
    } catch (err: unknown) {
      showAlert('Import Error', (err as Error)?.message || 'Failed to import leads.');
    } finally {
      setLoadingOperation(null);
    }
  };

  const importLeadsFromFile = async (
    file: File,
    overrideSetInfo?: { setId: string; setName: string; setNumber?: number | null }
  ) => {
    setLoadingOperation({
      type: 'import',
      message: `Reading and parsing ${file.name}...`,
    });

    try {
      const { parseLeadFile } = await import('@/lib/importers/leadFileImporter');
      const { leads: parsedLeads } = await parseLeadFile(file, pipelineType);

      if (parsedLeads.length === 0) {
        showAlert('Import Warning', 'No valid leads found in the selected file.');
        return;
      }

      const activeSet = sets.find((s) => s.id === selectedSetId);
      const setInfo = overrideSetInfo
        ? { ...overrideSetInfo, setNumber: overrideSetInfo.setNumber ?? undefined }
        : activeSet
          ? { setId: activeSet.id, setName: activeSet.set_name, setNumber: activeSet.set_number ?? undefined }
          : undefined;

      // Comprehensive duplicate detection across pipeline leads and within-batch rows
      const { hasDuplicates, duplicateLeads, nonDuplicateLeads } = detectDuplicateLeads(
        parsedLeads,
        guests,
        pipelineType
      );

      if (hasDuplicates) {
        setLoadingOperation(null);
        setDuplicateModalConfig({
          isOpen: true,
          duplicates: duplicateLeads,
          totalLeadsCount: parsedLeads.length,
          onConfirmYes: () => {
            executeImport(parsedLeads, setInfo);
            showToast(`Imported all ${parsedLeads.length} leads (including ${duplicateLeads.length} duplicate${duplicateLeads.length === 1 ? '' : 's'}).`, 'info');
          },
          onConfirmNo: () => {
            if (nonDuplicateLeads.length === 0) {
              showToast('All rows in the file were duplicates and have been skipped.', 'info');
            } else {
              executeImport(nonDuplicateLeads, setInfo);
              showToast(`Skipped ${duplicateLeads.length} duplicate(s). Imported ${nonDuplicateLeads.length} unique lead(s).`, 'success');
            }
          },
          onCancel: () => {
            setLoadingOperation(null);
          },
        });
        return;
      }

      await executeImport(parsedLeads, setInfo);
    } catch (err: unknown) {
      showAlert('Import Error', (err as Error)?.message || 'Failed to parse file.');
      setLoadingOperation(null);
    }
  };

  const importPOCsFromFile = async (
    file: File,
    overrideSetInfo?: { setId: string; setName: string; setNumber?: number | null }
  ) => {
    setLoadingOperation({
      type: 'import',
      message: `Reading and parsing POCs from ${file.name}...`,
    });

    try {
      const { parseLeadFile } = await import('@/lib/importers/leadFileImporter');
      const { leads: parsedLeads } = await parseLeadFile(file, {
        pipelineType,
        isPocImport: true,
      });

      if (parsedLeads.length === 0) {
        showAlert('Import Warning', 'No valid POCs found in the selected file.');
        return;
      }

      const activeSet = sets.find((s) => s.id === selectedSetId);
      const setInfo = overrideSetInfo
        ? { ...overrideSetInfo, setNumber: overrideSetInfo.setNumber ?? undefined }
        : activeSet
          ? { setId: activeSet.id, setName: activeSet.set_name, setNumber: activeSet.set_number ?? undefined }
          : undefined;

      // Duplicate detection
      const { hasDuplicates, duplicateLeads, nonDuplicateLeads } = detectDuplicateLeads(
        parsedLeads,
        guests,
        pipelineType
      );

      if (hasDuplicates) {
        setLoadingOperation(null);
        setDuplicateModalConfig({
          isOpen: true,
          duplicates: duplicateLeads,
          totalLeadsCount: parsedLeads.length,
          onConfirmYes: () => {
            executeImport(parsedLeads, setInfo);
            showToast(`Imported all ${parsedLeads.length} POCs (including ${duplicateLeads.length} duplicate${duplicateLeads.length === 1 ? '' : 's'}).`, 'info');
          },
          onConfirmNo: () => {
            if (nonDuplicateLeads.length === 0) {
              showToast('All rows in the file were duplicates and have been skipped.', 'info');
            } else {
              executeImport(nonDuplicateLeads, setInfo);
              showToast(`Skipped ${duplicateLeads.length} duplicate(s). Imported ${nonDuplicateLeads.length} unique POC(s).`, 'success');
            }
          },
          onCancel: () => {
            setLoadingOperation(null);
          },
        });
        return;
      }

      await executeImport(parsedLeads, setInfo);
    } catch (err: unknown) {
      showAlert('Import Error', (err as Error)?.message || 'Failed to parse file.');
      setLoadingOperation(null);
    }
  };

  const handleCreateSet = async (setName: string, creatorName?: string, file?: File) => {
    setLoadingOperation({
      type: 'create_set',
      message: file ? `Creating set "${setName}" and importing leads...` : `Creating lead set "${setName}"...`,
    });
    try {
      const finalCreator = creatorName?.trim() || currentUserName || undefined;
      const res = await createLeadSetAction(setName, finalCreator, nextSetNumber, pipelineType);
      if (res.success && res.data) {
        const newSet = res.data as LeadSet;
        setSets((prev) => [newSet, ...prev]);
        handleSelectSet(newSet.id);
        if (!file) {
          showToast(`Lead set "${newSet.set_name}" created successfully!`, 'success');
        }
        if (file) {
          await importLeadsFromFile(file, { setId: newSet.id, setName: newSet.set_name, setNumber: newSet.set_number });
        }
      } else {
        showAlert('Set Creation Failed', res.error || 'Failed to create lead set. Please try again.');
      }
    } finally {
      if (!file) {
        setLoadingOperation(null);
      }
    }
  };

  const getExportData = (activeSetName: string) => {
    const exportTargets =
      selectedIds.length > 0
        ? guests.filter((g) => selectedIds.includes(g.id))
        : filteredGuests;

    return buildPipelineExportData({
      isYtSorting,
      isEditorView,
      exportTargets,
      allGuests: guests,
      sets,
      selectedSetId,
      activeSetName,
      potentialFilter,
      statusFilter,
      activeTab,
      currentUserName,
    });
  };

  const handleExportExcel = async (activeSetName: string) => {
    const { headers, dataRows, baseName } = getExportData(activeSetName);
    const { exportToExcelFile } = await import('@/lib/exporters/pipelineExporter');
    await exportToExcelFile(headers, dataRows, baseName);
  };

  const handleExportCSV = (activeSetName: string) => {
    const { headers, dataRows, baseName } = getExportData(activeSetName);
    exportToCSVFile(headers, dataRows, baseName);
  };

  // Metrics calculation
  const metrics = useMemo(() => {
    let scopedGuests = selectedSetId === 'all'
      ? guests
      : selectedSetId === 'unassigned'
        ? guests.filter((g) => !g.set_id)
        : guests.filter((g) => g.set_id === selectedSetId);

    if (isEditorView) {
      scopedGuests = scopedGuests.filter((g) => g.outreach_channel === 'sample');
    }

    const isPersonLead = (g: Guest) => {
      const coLower = (g.company || '').trim().toLowerCase();
      const nameLower = (g.name || '').trim().toLowerCase();
      return Boolean(nameLower && nameLower !== coLower);
    };

    // Leads are based on distinct companies (company rows), POCs are the people under those companies
    const distinctCompanyKeys = new Set<string>();
    scopedGuests.forEach((g) => {
      if (!isPersonLead(g)) {
        const co = g.company?.trim().toLowerCase();
        distinctCompanyKeys.add(co || `solo_${g.id}`);
      }
    });
    // Fallback: if there are no pure company records, fallback to total scoped records
    const total = distinctCompanyKeys.size > 0 ? distinctCompanyKeys.size : scopedGuests.length;
    const isMailSent = (g: Guest) => {
      const hasEmailTouches = g.touches && g.touches.length > 0;
      const statusPassedNew = g.status && g.status !== 'new';
      return Boolean(statusPassedNew || hasEmailTouches);
    };

    const isLinkedinSent = (g: Guest) => {
      const hasLinkedinTouches = g.linkedin_touches && g.linkedin_touches.length > 0;
      const statusPassedNew = g.linkedin_status && g.linkedin_status !== 'new';
      return Boolean(statusPassedNew || hasLinkedinTouches);
    };

    const mailSent = scopedGuests.filter(isMailSent).length;
    const linkedinSent = scopedGuests.filter(isLinkedinSent).length;
    const sent = scopedGuests.filter((g) => isMailSent(g) || isLinkedinSent(g)).length;

    const mailSentNotLinkedin = scopedGuests.filter(
      (g) => isMailSent(g) && !isLinkedinSent(g)
    ).length;

    const inTalk = scopedGuests.filter((g) => g.status === 'in-talk' || g.status === 'replied' || g.linkedin_status === 'in-talk').length;
    const meetings = scopedGuests.filter((g) => g.status === 'meeting' || g.linkedin_status === 'meeting').length;
    const converted = scopedGuests.filter((g) => g.status === 'converted' || g.status === 'closed' || g.linkedin_status === 'converted').length;
    const rejected = scopedGuests.filter((g) => g.status === 'rejected' || g.status === 'passed' || g.linkedin_status === 'rejected').length;
    const unmapped = scopedGuests.filter(
      (g) => !g.icp_tier || g.icp_tier === 'unmapped' || !g.outreach_channel || g.outreach_channel === 'unmapped'
    ).length;

    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    const EMAIL_GAPS = EMAIL_SEQUENCE_STEPS.map((s) => s.gapDays);
    const LINKEDIN_GAPS = LINKEDIN_SEQUENCE_STEPS.map((s) => s.gapDays);

    const isMailFollowUpDue = (g: Guest) => {
      const isTerminal = g.status === 'converted' || g.status === 'closed' || g.status === 'rejected' || g.status === 'passed';
      if (isTerminal) return false;

      const touches = g.touches || [];
      let lastLoggedIdx = -1;
      for (let i = touches.length - 1; i >= 0; i--) {
        if (touches[i] && touches[i].trim().length > 0) {
          lastLoggedIdx = i;
          break;
        }
      }

      if (lastLoggedIdx === -1 || lastLoggedIdx >= 4) return false;

      const lastDate = new Date(touches[lastLoggedIdx]);
      if (isNaN(lastDate.getTime())) return false;

      const nextStepIdx = lastLoggedIdx + 1;
      const daysFromLast = EMAIL_GAPS[nextStepIdx] - EMAIL_GAPS[lastLoggedIdx];
      const nextDueDate = new Date(lastDate);
      nextDueDate.setDate(nextDueDate.getDate() + daysFromLast);

      return nextDueDate <= todayEnd;
    };

    const isLinkedinFollowUpDue = (g: Guest) => {
      const isTerminal = g.linkedin_status === 'converted' || g.linkedin_status === 'closed' || g.linkedin_status === 'rejected' || g.linkedin_status === 'passed';
      if (isTerminal) return false;

      const liTouches = g.linkedin_touches || [];
      let lastLoggedIdx = -1;
      for (let i = liTouches.length - 1; i >= 0; i--) {
        if (liTouches[i] && liTouches[i].trim().length > 0) {
          lastLoggedIdx = i;
          break;
        }
      }

      if (lastLoggedIdx === -1 || lastLoggedIdx >= 2) return false;

      const lastDate = new Date(liTouches[lastLoggedIdx]);
      if (isNaN(lastDate.getTime())) return false;

      const nextStepIdx = lastLoggedIdx + 1;
      const daysFromLast = LINKEDIN_GAPS[nextStepIdx] - LINKEDIN_GAPS[lastLoggedIdx];
      const nextDueDate = new Date(lastDate);
      nextDueDate.setDate(nextDueDate.getDate() + daysFromLast);

      return nextDueDate <= todayEnd;
    };

    const mailFollowUpPending = scopedGuests.filter(isMailFollowUpDue).length;
    const linkedinFollowUpPending = scopedGuests.filter(isLinkedinFollowUpDue).length;
    const followUpPending = mailFollowUpPending + linkedinFollowUpPending;

    const contactRate = total > 0 ? Math.round((sent / total) * 100) : 0;
    const conversionRate = total > 0 ? Math.round(((meetings + converted) / total) * 100) : 0;

    return {
      total,
      sent,
      mailSent,
      linkedinSent,
      mailSentNotLinkedin,
      inTalk,
      meetings,
      converted,
      rejected,
      unmapped,
      mailFollowUpPending,
      linkedinFollowUpPending,
      followUpPending,
      contactRate,
      conversionRate,
      newCount: scopedGuests.filter((g) => g.status === 'new').length,
    };
  }, [guests, selectedSetId, isEditorView]);

  return {
    guests,
    setGuests,
    sets,
    setSets,
    selectedSetId,
    handleSelectSet,
    activeTab,
    handleTabChange,
    searchQuery,
    setSearchQuery,
    statusFilter,
    setStatusFilter,
    icpFilter,
    setIcpFilter,
    potentialFilter,
    setPotentialFilter,
    tierFilter,
    setTierFilter,
    subCountSort,
    setSubCountSort,
    handleToggleSubCountSort,
    selectedIds,
    setSelectedIds,
    currentPage,
    setCurrentPage,
    totalPages,
    pageSize: PAGE_SIZE,
    filteredGuests,
    paginatedGuests,
    nextSetNumber,
    isPending,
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
    importPOCsFromFile,
    handleExportExcel,
    handleExportCSV,
    metrics,
    canManageLeads,
    isReadOnlyEditorTable,
    isEditorView,
    isYtSorting,
    isOwnerOfSet,
    canEditSet,
    canEditLead,
    canEditSelectedSet,
    isOwnerOfSelectedSet,
  };
}

