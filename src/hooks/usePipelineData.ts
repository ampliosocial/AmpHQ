'use client';

import React, { useState, useTransition, useMemo, useRef, useSyncExternalStore, useCallback } from 'react';
import { Guest, LeadSet, UserRole, DuplicateMatchItem } from '@/types/crm';
import {
  createGuestAction,
  updateGuestAction,
  deleteGuestAction,
  bulkDeleteGuestsAction,
  bulkImportGuestsAction,
  getAllAgencyLeadsForDeduplicationAction,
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

export interface UsePipelineOptions {
  initialGuests: Guest[];
  initialSets?: LeadSet[];
  currentUserRole?: UserRole;
  isEditorPipeline?: boolean;
  pipelineType?: 'lead' | 'yt_sorting';
  currentUserName?: string;
  currentUserId?: string;
}

export function usePipelineData({
  initialGuests,
  initialSets = [],
  currentUserRole = 'agency_owner',
  isEditorPipeline = false,
  pipelineType = 'lead',
  currentUserName,
  currentUserId,
}: UsePipelineOptions) {
  const isActualEditor = currentUserRole === 'editor' || currentUserRole === 'manager' || currentUserRole === 'client';
  const isYtSorting = pipelineType === 'yt_sorting';
  const isEditorView = !isYtSorting && (isActualEditor || isEditorPipeline);
  const isReadOnlyEditorTable = !isActualEditor && isEditorPipeline;
  const canManageLeads = !isActualEditor && !isEditorPipeline;

  const storageKey = isEditorView
    ? 'amphq_editor_selected_set_id'
    : pipelineType === 'yt_sorting'
      ? 'amphq_yt_sorting_selected_set_id'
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
    return () => {
      window.removeEventListener('storage', callback);
      window.removeEventListener('amphq_storage_change', callback);
    };
  }, []);

  const getClientSnapshot = useCallback(() => {
    try {
      return localStorage.getItem(storageKey) || 'all';
    } catch {
      return 'all';
    }
  }, [storageKey]);

  const getServerSnapshot = useCallback(() => 'all', []);

  const storedSetId = useSyncExternalStore(
    subscribeToStorage,
    getClientSnapshot,
    getServerSnapshot
  );

  const [localSelectedSetId, setLocalSelectedSetId] = useState<string | null>(null);
  const selectedSetId = localSelectedSetId !== null ? localSelectedSetId : storedSetId;

  // Permission checkers for set & lead ownership
  const canEditSet = useCallback(
    (leadSet: LeadSet | null | undefined): boolean => {
      if (!leadSet) return true;
      if (leadSet.created_by && currentUserId) {
        return leadSet.created_by === currentUserId;
      }
      if (leadSet.creator_name && currentUserName) {
        return leadSet.creator_name.toLowerCase() === currentUserName.toLowerCase();
      }
      return true;
    },
    [currentUserId, currentUserName]
  );

  const canEditGuest = useCallback(
    (guest: Guest | null | undefined): boolean => {
      if (!guest) return false;
      if (isEditorView) return false;
      if (guest.set_id) {
        const guestSet = sets.find((s) => s.id === guest.set_id);
        if (guestSet) {
          return canEditSet(guestSet);
        }
      }
      if (guest.created_by && currentUserId) {
        return guest.created_by === currentUserId;
      }
      return true;
    },
    [isEditorView, sets, canEditSet, currentUserId]
  );

  const currentSelectedSet =
    selectedSetId !== 'all' && selectedSetId !== 'unassigned'
      ? sets.find((s) => s.id === selectedSetId) || null
      : null;

  const isCurrentSetOwner = currentSelectedSet ? canEditSet(currentSelectedSet) : true;
  const selectedSetCreator = currentSelectedSet?.creator_name || '';

  const [activeTab, setActiveTab] = useState<string>(isEditorView ? 'sample' : 'all');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [icpFilter, setIcpFilter] = useState('all');
  const [potentialFilter, setPotentialFilter] = useState('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [isPending, startTransition] = useTransition();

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
  const toastTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const toastExitTimeoutRef = useRef<NodeJS.Timeout | null>(null);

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

  const handleSelectSet = (newSetId: string) => {
    startTransition(() => {
      setLocalSelectedSetId(newSetId);
    });
    try {
      localStorage.setItem(storageKey, newSetId);
      window.dispatchEvent(new Event('amphq_storage_change'));
    } catch {
      // Ignore
    }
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
    duplicates: DuplicateMatchItem[];
    totalParsed: number;
    onConfirmYes: () => void;
    onConfirmNo: () => void;
  }>({
    isOpen: false,
    duplicates: [],
    totalParsed: 0,
    onConfirmYes: () => {},
    onConfirmNo: () => {},
  });

  const PAGE_SIZE = 20;

  const baseVisibleGuests = useMemo(() => {
    if (isEditorView) {
      return guests.filter((g) => g.outreach_channel === 'sample');
    }
    return guests;
  }, [guests, isEditorView]);

  const filteredGuests = useMemo(() => {
    return baseVisibleGuests.filter((guest) => {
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
      if (!isYtSorting && statusFilter !== 'all' && guest.status !== statusFilter) {
        return false;
      }
      if (!isYtSorting && icpFilter !== 'all' && guest.icp_tier !== icpFilter) {
        return false;
      }
      if (isYtSorting && potentialFilter !== 'all' && (guest.potential || 'unmapped') !== potentialFilter) {
        return false;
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
  }, [baseVisibleGuests, selectedSetId, activeTab, statusFilter, icpFilter, potentialFilter, isYtSorting, searchQuery]);

  // Reset current page when filters change
  const [filterSignature, setFilterSignature] = useState(() => `${selectedSetId}|${activeTab}|${statusFilter}|${icpFilter}|${potentialFilter}|${searchQuery}`);
  const currentFilterSignature = `${selectedSetId}|${activeTab}|${statusFilter}|${icpFilter}|${potentialFilter}|${searchQuery}`;
  if (currentFilterSignature !== filterSignature) {
    setFilterSignature(currentFilterSignature);
    setCurrentPage(1);
  }

  const totalPages = Math.ceil(filteredGuests.length / PAGE_SIZE) || 1;
  const paginatedGuests = useMemo(() => {
    const startIndex = (currentPage - 1) * PAGE_SIZE;
    return filteredGuests.slice(startIndex, startIndex + PAGE_SIZE);
  }, [filteredGuests, currentPage]);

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

    if (!canEditSet(targetSet)) {
      showAlert(
        'Permission Denied',
        `You cannot delete this set because it was created by ${targetSet.creator_name || 'another user'}.`,
        'danger'
      );
      return;
    }

    const setLeads = guests.filter((g) => g.set_id === setId);
    const lockedLeads = setLeads.filter((g) => g.status === 'ongoing' || g.status === 'edited');

    let extraNote = '';
    if (lockedLeads.length > 0) {
      extraNote = ` Note: ${lockedLeads.length} lead(s) with ongoing or edited status cannot be deleted and will be kept as unassigned.`;
    }

    setConfirmModalConfig({
      isOpen: true,
      title: `Delete Set "${targetSet.set_name}"`,
      message: `How would you like to handle leads in this set? You can either delete the set and all of its leads, or delete only the set while keeping the leads unassigned.${extraNote}`,
      type: 'warning',
      actions: [
        {
          label: 'Cancel',
          onClick: () => { },
          variant: 'secondary',
        },
        {
          label: 'Keep Leads (Unassign)',
          onClick: () => executeDeleteSet(setId, false),
          variant: 'primary',
        },
        {
          label: 'Delete Set & Leads',
          onClick: () => executeDeleteSet(setId, true),
          variant: 'danger',
        },
      ],
    });
  };

  const handleUpdateSet = async (setId: string, updates: { setName?: string; creatorName?: string }) => {
    const targetSet = sets.find((s) => s.id === setId);
    if (targetSet && !canEditSet(targetSet)) {
      showAlert(
        'Permission Denied',
        `You cannot modify this set because it was created by ${targetSet.creator_name || 'another user'}.`,
        'warning'
      );
      return;
    }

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
    const targetSetId = (formData.set_id as string) || (selectedSetId !== 'all' && selectedSetId !== 'unassigned' ? selectedSetId : null);
    if (targetSetId) {
      const targetSet = sets.find((s) => s.id === targetSetId);
      if (targetSet && !canEditSet(targetSet)) {
        showAlert(
          'Permission Denied',
          `You cannot add leads to this set because it was created by ${targetSet.creator_name || 'another user'}.`,
          'warning'
        );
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
    if (currentGuest && !canEditGuest(currentGuest)) {
      showAlert(
        'Permission Denied',
        'You cannot edit leads that belong to another user\'s set.',
        'warning'
      );
      return;
    }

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
    if (targetGuest && (targetGuest.status === 'ongoing' || targetGuest.status === 'edited')) {
      showAlert(
        'Cannot Delete Lead',
        `"${targetGuest.name || 'This lead'}" cannot be deleted because its client edit status is currently ${targetGuest.status}.`,
        'warning'
      );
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
    if (target && !canEditGuest(target)) {
      showAlert(
        'Permission Denied',
        'You cannot delete leads that belong to another user\'s set.',
        'danger'
      );
      return;
    }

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
    const editableSelectedGuests = selectedGuests.filter((g) => canEditGuest(g));

    if (editableSelectedGuests.length === 0) {
      showAlert(
        'Permission Denied',
        'None of the selected leads can be deleted because they belong to other users\' sets.',
        'danger'
      );
      return;
    }

    const lockedLeads = editableSelectedGuests.filter((g) => g.status === 'ongoing' || g.status === 'edited');

    if (lockedLeads.length === editableSelectedGuests.length) {
      showAlert(
        'Cannot Delete Leads',
        'All editable selected leads cannot be deleted because their client edit status is currently ongoing or edited.',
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

  const handleClearSelection = () => {
    setSelectedIds([]);
  };

  const handleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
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
    const targetSetId = overrideSetInfo?.setId || (selectedSetId !== 'all' && selectedSetId !== 'unassigned' ? selectedSetId : null);
    if (targetSetId) {
      const targetSet = sets.find((s) => s.id === targetSetId);
      if (targetSet && !canEditSet(targetSet)) {
        showAlert(
          'Permission Denied',
          `You cannot import leads into this set because it was created by ${targetSet.creator_name || 'another user'}.`,
          'warning'
        );
        return;
      }
    }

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

      // Cross-Pipeline Duplicate Detection (Across all lead & YT sorting sets)
      let allAgencyLeads = guests;
      try {
        const agencyLeadsRes = await getAllAgencyLeadsForDeduplicationAction();
        if (agencyLeadsRes.success && agencyLeadsRes.data) {
          allAgencyLeads = agencyLeadsRes.data as unknown as Guest[];
        }
      } catch (e) {
        console.warn('Could not fetch cross-pipeline leads for deduplication check, using local state:', e);
      }

      const normalizeUrl = (url?: string) => {
        if (!url) return '';
        return url.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/$/, '');
      };

      const normalizeEmail = (email?: string) => {
        if (!email) return '';
        return email.trim().toLowerCase();
      };

      // Build lookup maps for rich duplicate detail tracking
      const ytLookup = new Map<string, Guest>();
      const wsLookup = new Map<string, Guest>();
      const liLookup = new Map<string, Guest>();
      const emLookup = new Map<string, Guest>();
      const compLookup = new Map<string, Guest>();
      const nameLookup = new Map<string, Guest>();

      allAgencyLeads.forEach((g) => {
        const yt = normalizeUrl(g.youtube);
        if (yt && !ytLookup.has(yt)) ytLookup.set(yt, g);

        const ws = normalizeUrl(g.website);
        if (ws && !wsLookup.has(ws)) wsLookup.set(ws, g);

        const li = normalizeUrl(g.linkedin);
        if (li && !liLookup.has(li)) liLookup.set(li, g);

        const em = normalizeEmail(g.email);
        if (em && !emLookup.has(em)) emLookup.set(em, g);

        const comp = g.company?.trim().toLowerCase();
        if (comp && !compLookup.has(comp)) compLookup.set(comp, g);

        const name = g.name?.trim().toLowerCase();
        if (name && !nameLookup.has(name)) nameLookup.set(name, g);
      });

      const duplicateMatches: DuplicateMatchItem[] = [];
      const nonDuplicateLeads: Partial<Guest>[] = [];

      for (const lead of parsedLeads) {
        let matchedGuest: Guest | undefined;
        let reason = '';

        const yt = normalizeUrl(lead.youtube);
        const ws = normalizeUrl(lead.website);
        const li = normalizeUrl(lead.linkedin);
        const em = normalizeEmail(lead.email);
        const comp = lead.company?.trim().toLowerCase();
        const name = lead.name?.trim().toLowerCase();

        if (yt && ytLookup.has(yt)) {
          matchedGuest = ytLookup.get(yt);
          reason = `YouTube: ${yt}`;
        } else if (em && emLookup.has(em)) {
          matchedGuest = emLookup.get(em);
          reason = `Email: ${lead.email}`;
        } else if (li && liLookup.has(li)) {
          matchedGuest = liLookup.get(li);
          reason = `LinkedIn: ${li}`;
        } else if (ws && wsLookup.has(ws)) {
          matchedGuest = wsLookup.get(ws);
          reason = `Website: ${ws}`;
        } else if (comp && compLookup.has(comp)) {
          matchedGuest = compLookup.get(comp);
          reason = `Company: ${lead.company}`;
        } else if (name && !comp && !yt && !ws && !li && !em && nameLookup.has(name)) {
          matchedGuest = nameLookup.get(name);
          reason = `Name: ${lead.name}`;
        }

        if (matchedGuest) {
          duplicateMatches.push({
            lead,
            matchedWith: {
              id: matchedGuest.id,
              name: matchedGuest.name,
              company: matchedGuest.company,
              set_name: matchedGuest.set_name || null,
              pipeline_type: matchedGuest.pipeline_type || 'lead',
            },
            matchedReason: reason,
          });
        } else {
          nonDuplicateLeads.push(lead);
        }
      }

      if (duplicateMatches.length > 0) {
        setLoadingOperation(null);
        setDuplicateModalConfig({
          isOpen: true,
          duplicates: duplicateMatches,
          totalParsed: parsedLeads.length,
          onConfirmYes: () => {
            executeImport(parsedLeads, setInfo);
          },
          onConfirmNo: () => {
            if (nonDuplicateLeads.length === 0) {
              showToast('All rows in the file were duplicates and have been skipped.', 'info');
            } else {
              executeImport(nonDuplicateLeads, setInfo);
            }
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
      const res = await createLeadSetAction(setName, creatorName, nextSetNumber, pipelineType);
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

    const total = scopedGuests.length;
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

    const EMAIL_GAPS = [0, 2, 6, 13, 20];
    const LINKEDIN_GAPS = [0, 3, 7];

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
    selectedIds,
    setSelectedIds,
    currentPage,
    setCurrentPage,
    totalPages,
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
    handleExportExcel,
    handleExportCSV,
    metrics,
    canManageLeads,
    isReadOnlyEditorTable,
    isEditorView,
    isYtSorting,
    canEditGuest,
    canEditSet,
    isCurrentSetOwner,
    selectedSetCreator,
  };
}
