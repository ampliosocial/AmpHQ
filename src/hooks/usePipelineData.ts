'use client';

import React, { useState, useEffect, useTransition, useMemo, useRef } from 'react';
import { Guest, LeadSet, UserRole } from '@/types/crm';
import {
  isUnavailableText,
  sanitizeUrlValue,
  POTENTIAL_OPTIONS,
} from '@/lib/constants';
import {
  createGuestAction,
  updateGuestAction,
  deleteGuestAction,
  bulkDeleteGuestsAction,
  bulkImportGuestsAction,
  createLeadSetAction,
  updateLeadSetAction,
  deleteLeadSetAction,
} from '@/actions/guests';
import * as XLSX from 'xlsx';
import { ConfirmModalAction } from '@/components/common/ConfirmModal';

export interface UsePipelineOptions {
  initialGuests: Guest[];
  initialSets?: LeadSet[];
  currentUserRole?: UserRole;
  isEditorPipeline?: boolean;
  pipelineType?: 'lead' | 'yt_sorting';
}

export function usePipelineData({
  initialGuests,
  initialSets = [],
  currentUserRole = 'agency_owner',
  isEditorPipeline = false,
  pipelineType = 'lead',
}: UsePipelineOptions) {
  const isActualEditor = currentUserRole === 'editor' || currentUserRole === 'manager' || currentUserRole === 'client';
  const isYtSorting = pipelineType === 'yt_sorting';
  const isEditorView = !isYtSorting && (isActualEditor || isEditorPipeline);
  const isReadOnlyEditorTable = !isActualEditor && isEditorPipeline;
  const canManageLeads = !isActualEditor && !isEditorPipeline;

  const [guests, setGuests] = useState<Guest[]>(initialGuests);
  const [sets, setSets] = useState<LeadSet[]>(initialSets);
  const [selectedSetId, setSelectedSetId] = useState<string>('all');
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

  // Sync state with server-revalidated props without losing order or pending in-flight updates
  useEffect(() => {
    setGuests((prev) => {
      if (prev.length === 0) return initialGuests;
      const initialMap = new Map(initialGuests.map((g) => [g.id, g]));
      const updated = prev.map((g) => {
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
      const existingIds = new Set(prev.map((g) => g.id));
      const newlyAdded = initialGuests.filter((g) => !existingIds.has(g.id));
      return newlyAdded.length > 0 ? [...newlyAdded, ...updated] : updated;
    });
  }, [initialGuests]);

  useEffect(() => {
    setSets(initialSets);
  }, [initialSets]);

  // Key storage namespace based on view & pipeline type
  const storageKey = isEditorView
    ? 'greenroom_editor_selected_set_id'
    : pipelineType === 'yt_sorting'
      ? 'greenroom_yt_sorting_selected_set_id'
      : 'greenroom_selected_set_id';

  // Restore selected set from localStorage on initial render
  useEffect(() => {
    try {
      const savedSet = localStorage.getItem(storageKey);
      if (savedSet) {
        setSelectedSetId(savedSet);
      }
    } catch {
      // Ignore localStorage errors in private browsing
    }
  }, [storageKey]);

  const handleSelectSet = (newSetId: string) => {
    startTransition(() => {
      setSelectedSetId(newSetId);
    });
    try {
      localStorage.setItem(storageKey, newSetId);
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

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedSetId, activeTab, statusFilter, icpFilter, potentialFilter, searchQuery]);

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

    let patchPayload: Partial<Guest> = shouldSyncStatus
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

  const handleClearSelection = () => {
    setSelectedIds([]);
  };

  const handleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const parseCsvText = (text: string): string[][] => {
    const rows: string[][] = [];
    let i = 0;
    let field = '';
    let row: string[] = [];
    let inQuotes = false;
    const cleanText = text.replace(/\r\n/g, '\n');

    while (i < cleanText.length) {
      const c = cleanText[i];
      if (inQuotes) {
        if (c === '"') {
          if (cleanText[i + 1] === '"') {
            field += '"';
            i += 2;
            continue;
          }
          inQuotes = false;
          i++;
          continue;
        }
        field += c;
        i++;
        continue;
      } else {
        if (c === '"') {
          inQuotes = true;
          i++;
          continue;
        }
        if (c === ',') {
          row.push(field);
          field = '';
          i++;
          continue;
        }
        if (c === '\n') {
          row.push(field);
          rows.push(row);
          row = [];
          field = '';
          i++;
          continue;
        }
        field += c;
        i++;
        continue;
      }
    }
    if (field.length || row.length) {
      row.push(field);
      rows.push(row);
    }
    return rows.filter((r) => r.some((cell) => cell.trim() !== ''));
  };

  const importLeadsFromFile = (
    file: File,
    overrideSetInfo?: { setId: string; setName: string; setNumber?: number | null }
  ) => {
    const fileName = file.name.toLowerCase();
    const isExcel = fileName.endsWith('.xlsx') || fileName.endsWith('.xls');

    const processRows = (parsedRows: string[][]) => {
      if (parsedRows.length === 0) return;

      const headers = parsedRows[0].map((s) => String(s || '').trim().toLowerCase());
      const findColIdx = (keywords: string[], excludeKeywords: string[] = []): number => {
        return headers.findIndex((h) => {
          if (!h) return false;
          const matches = keywords.some((k) => h === k || h.includes(k));
          const excluded = excludeKeywords.some((e) => h.includes(e));
          return matches && !excluded;
        });
      };

      const colMap = {
        name: findColIdx(['name', 'guest', 'full name', 'lead name', 'client', 'contact name', 'channel name', 'creator', 'host', 'author']),
        company: findColIdx(['company', 'organization', 'org', 'business', 'agency', 'account', 'brand', 'channel']),
        email: findColIdx(['email', 'e-mail', 'mail', 'contact email', 'primary email', 'business email']),
        linkedin: findColIdx(['linkedin', 'li profile', 'linkedin url', 'li url', 'linkedin link', 'li']),
        website: findColIdx(['website', 'domain', 'web', 'site', 'url', 'homepage'], ['linkedin', 'youtube', 'episode', 'video']),
        youtube: findColIdx(['youtube', 'yt', 'youtube link', 'yt link', 'channel link', 'channel url', 'youtube channel']),
        role: findColIdx(['role', 'designation', 'title', 'job title', 'position', 'niche', 'category']),
        episode: findColIdx(['episode', 'ep name', 'podcast', 'show', 'episode title', 'video title', 'latest video', 'latest video title', 'video name', 'title']),
        episode_link: findColIdx(['episode link', 'ep link', 'episode url', 'show link', 'ep url', 'video link', 'video url', 'latest video url', 'latest video link']),
        confidence: findColIdx(['confidence', 'score', 'fit', 'rating']),
        icp_tier: findColIdx(['icp', 'tier', 'icp tier', 'icp level']),
        outreach_channel: findColIdx(['strategy', 'channel', 'outreach', 'outreach channel']),
        notes: findColIdx(['notes', 'note', 'comment', 'comments', 'remark', 'remarks', 'description', 'video date', 'upload date', 'published date', 'subscribers', 'views']),
      };

      const hasHeader =
        colMap.name !== -1 ||
        colMap.company !== -1 ||
        colMap.email !== -1 ||
        colMap.linkedin !== -1;

      const dataRows = hasHeader ? parsedRows.slice(1) : parsedRows;
      const parsedLeads: Partial<Guest>[] = [];

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      const isLikelyEmail = (val: string) => emailRegex.test(val);
      const isLikelyLinkedIn = (val: string) => val.toLowerCase().includes('linkedin.com/') || val.toLowerCase().includes('linkedin.com/in/');
      const isLikelyYouTube = (val: string) => val.toLowerCase().includes('youtube.com/') || val.toLowerCase().includes('youtu.be/');

      const originalHeaderRow = hasHeader ? parsedRows[0] : [];

      dataRows.forEach((r) => {
        // Build raw_data key-value mapping from original file headers and cells
        const rowRawData: Record<string, string> = {};
        r.forEach((cellVal, cIdx) => {
          const headerName = originalHeaderRow[cIdx] ? String(originalHeaderRow[cIdx]).trim() : `Column ${cIdx + 1}`;
          rowRawData[headerName] = String(cellVal ?? '');
        });

        let name = (colMap.name !== -1 ? r[colMap.name] : r[0]) || '';
        let company = (colMap.company !== -1 ? r[colMap.company] : r[1]) || '';
        let email = (colMap.email !== -1 ? r[colMap.email] : '') || '';
        let linkedin = (colMap.linkedin !== -1 ? r[colMap.linkedin] : '') || '';
        let website = (colMap.website !== -1 ? r[colMap.website] : '') || '';
        let youtube = (colMap.youtube !== -1 ? r[colMap.youtube] : '') || '';
        let role = (colMap.role !== -1 ? r[colMap.role] : '') || '';
        let episode = (colMap.episode !== -1 ? r[colMap.episode] : '') || '';
        let episode_link = (colMap.episode_link !== -1 ? r[colMap.episode_link] : '') || '';
        let confidence = (colMap.confidence !== -1 ? r[colMap.confidence] : '') || '';
        let icp_tier = (colMap.icp_tier !== -1 ? r[colMap.icp_tier] : '') || '';
        let outreach_channel = (colMap.outreach_channel !== -1 ? r[colMap.outreach_channel] : '') || '';
        let notes = (colMap.notes !== -1 ? r[colMap.notes] : '') || '';

        // If pipeline is yt_sorting, we only want company and socials (youtube, linkedin, website)
        // All other CSV columns remain intact in raw_data, but are not extracted into pipeline fields
        if (pipelineType === 'yt_sorting') {
          // If company is empty, try name
          if (!company && name) company = name;
          // Set name to company or creator so DB record is valid
          if (!name && company) name = company;
          if (!name) name = 'Lead';

          // Scan row only for socials if not found via headers
          if (!linkedin || !website || !youtube) {
            r.forEach((rawCell) => {
              const cell = String(rawCell || '').trim();
              if (!cell || isUnavailableText(cell)) return;
              if (!linkedin && isLikelyLinkedIn(cell)) {
                linkedin = cell;
                return;
              }
              if (!youtube && isLikelyYouTube(cell)) {
                youtube = cell;
                return;
              }
            });
          }

          parsedLeads.push({
            name: String(name).trim() || 'Lead',
            company: isUnavailableText(company) ? '' : String(company).trim(),
            linkedin: sanitizeUrlValue(linkedin),
            website: sanitizeUrlValue(website),
            youtube: sanitizeUrlValue(youtube),
            email: '',
            episode: '',
            episode_link: '',
            confidence: 'Medium',
            icp_tier: 'unmapped',
            outreach_channel: 'unmapped',
            role: '',
            status: 'new',
            potential: 'unmapped',
            notes: '',
            touches: [],
            raw_data: rowRawData,
          });
          return;
        }

        if (!email || !linkedin || !website || !youtube) {
          r.forEach((rawCell, cIdx) => {
            const cell = String(rawCell || '').trim();
            if (!cell || isUnavailableText(cell)) return;

            if (!email && isLikelyEmail(cell)) {
              email = cell;
              return;
            }
            if (!linkedin && isLikelyLinkedIn(cell)) {
              linkedin = cell;
              return;
            }
            if (!youtube && isLikelyYouTube(cell)) {
              youtube = cell;
              return;
            }

            if (!hasHeader) {
              if (cIdx === 2 && !linkedin) linkedin = cell;
              if (cIdx === 3 && !website) website = cell;
              if (cIdx === 4 && !youtube) youtube = cell;
              if (cIdx === 5 && !email) email = cell;
              if (cIdx === 6 && !episode) episode = cell;
              if (cIdx === 7 && !episode_link) episode_link = cell;
              if (cIdx === 8 && !confidence) confidence = cell;
              if (cIdx === 9 && !icp_tier) icp_tier = cell;
              if (cIdx === 10 && !outreach_channel) outreach_channel = cell;
              if (cIdx === 11 && !role) role = cell;
              if ((cIdx === 12 || cIdx === 15) && !notes) notes = cell;
            }
          });
        }

        const trimmedName = String(name).trim();
        if (!trimmedName || isUnavailableText(trimmedName)) return;

        parsedLeads.push({
          name: trimmedName,
          company: isUnavailableText(company) ? '' : String(company).trim(),
          linkedin: sanitizeUrlValue(linkedin),
          website: sanitizeUrlValue(website),
          youtube: sanitizeUrlValue(youtube),
          email: isUnavailableText(email) ? '' : String(email).trim(),
          episode: isUnavailableText(episode) ? '' : String(episode).trim(),
          episode_link: sanitizeUrlValue(episode_link),
          confidence: ['High', 'Medium', 'Low'].includes(String(confidence).trim())
            ? (String(confidence).trim() as 'High' | 'Medium' | 'Low')
            : 'Medium',
          icp_tier: String(icp_tier).trim() || 'unmapped',
          outreach_channel: String(outreach_channel).trim() || 'unmapped',
          role: isUnavailableText(role) ? '' : String(role).trim(),
          status: 'new',
          notes: String(notes).trim(),
          touches: [],
          raw_data: rowRawData,
        });
      });

      if (parsedLeads.length > 0) {
        const activeSet = sets.find((s) => s.id === selectedSetId);
        const setInfo = overrideSetInfo
          ? { ...overrideSetInfo, setNumber: overrideSetInfo.setNumber ?? undefined }
          : activeSet
            ? { setId: activeSet.id, setName: activeSet.set_name, setNumber: activeSet.set_number ?? undefined }
            : undefined;

        setLoadingOperation({
          type: 'import',
          message: `Importing ${parsedLeads.length} leads${setInfo?.setName ? ` into "${setInfo.setName}"` : ''}...`,
        });

        startTransition(async () => {
          try {
            const res = await bulkImportGuestsAction(parsedLeads, setInfo, pipelineType);
            if (res.success) {
              if (res.data && res.data.length > 0) {
                setGuests((prev) => [...(res.data as Guest[]), ...prev]);
              } else {
                const newGuests: Guest[] = parsedLeads.map((pl, idx) => ({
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
              showToast(`Imported ${parsedLeads.length} lead(s) successfully!`, 'success');
            } else {
              showAlert('Import Error', res.error || 'Failed to import leads. Please verify your file format.');
            }
          } finally {
            setLoadingOperation(null);
          }
        });
      }
    };

    if (isExcel) {
      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const buffer = event.target?.result as ArrayBuffer;
          if (!buffer) return;
          const workbook = XLSX.read(buffer, { type: 'array' });
          const firstSheetName = workbook.SheetNames[0];
          if (!firstSheetName) return;
          const worksheet = workbook.Sheets[firstSheetName];
          const rawRows = XLSX.utils.sheet_to_json<string[]>(worksheet, { header: 1, defval: '' });
          const stringRows: string[][] = rawRows.map((r) =>
            Array.isArray(r) ? r.map((c) => String(c ?? '').trim()) : []
          ).filter((r) => r.some((c) => c !== ''));
          processRows(stringRows);
        } catch (err: unknown) {
          showAlert('Excel Read Error', (err as Error)?.message || 'Failed to read Excel file.');
        }
      };
      reader.readAsArrayBuffer(file);
    } else {
      const reader = new FileReader();
      reader.onload = (event) => {
        const text = event.target?.result as string;
        if (!text) return;
        const parsedRows = parseCsvText(text.trim());
        processRows(parsedRows);
      };
      reader.readAsText(file);
    }
  };

  const handleCreateSet = async (setName: string, creatorName?: string, file?: File) => {
    setLoadingOperation({
      type: 'create_set',
      message: file ? `Creating set "${setName}" and importing leads...` : `Creating lead set "${setName}"...`,
    });
    startTransition(async () => {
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
            importLeadsFromFile(file, { setId: newSet.id, setName: newSet.set_name, setNumber: newSet.set_number });
          }
        } else {
          showAlert('Set Creation Failed', res.error || 'Failed to create lead set. Please try again.');
        }
      } finally {
        if (!file) {
          setLoadingOperation(null);
        }
      }
    });
  };

  const getExportData = (activeSetName: string) => {
    const exportTargets =
      selectedIds.length > 0
        ? guests.filter((g) => selectedIds.includes(g.id))
        : filteredGuests;

    if (isYtSorting) {
      // Check if any leads have preserved raw_data from their original import
      const hasAnyRawData = exportTargets.some((g) => g.raw_data && Object.keys(g.raw_data).length > 0);

      let ytHeaders: string[] = [];
      let ytDataRows: (string | number)[][] = [];

      if (hasAnyRawData) {
        // Collect all distinct original keys while preserving first-seen order
        const rawKeys: string[] = [];
        exportTargets.forEach((g) => {
          if (g.raw_data) {
            Object.keys(g.raw_data).forEach((k) => {
              if (!rawKeys.includes(k)) {
                rawKeys.push(k);
              }
            });
          }
        });

        // If 'Potential' is not in rawKeys, append it. Also check for Notes.
        const headersToExport = [...rawKeys];
        const hasPotentialCol = headersToExport.some((h) => h.toLowerCase() === 'potential');
        if (!hasPotentialCol) {
          headersToExport.push('Potential');
        }
        const hasNotesCol = headersToExport.some((h) => h.toLowerCase() === 'notes' || h.toLowerCase() === 'note');
        if (!hasNotesCol) {
          headersToExport.push('Notes');
        }

        ytHeaders = headersToExport;
        ytDataRows = exportTargets.map((g) => {
          const potLabel = POTENTIAL_OPTIONS.find((p) => p.value === (g.potential || 'unmapped'))?.label || 'Unmapped';
          return headersToExport.map((colHeader) => {
            const lowerHeader = colHeader.toLowerCase();
            if (lowerHeader === 'potential') {
              return potLabel;
            }
            if (lowerHeader === 'notes' || lowerHeader === 'note') {
              return g.notes || g.raw_data?.[colHeader] || '';
            }
            // If the column exists in raw_data, return the original data
            if (g.raw_data && g.raw_data[colHeader] !== undefined) {
              return g.raw_data[colHeader];
            }
            // Fallbacks for leads added manually without raw_data
            if (lowerHeader.includes('company') || lowerHeader.includes('channel')) return g.company || g.name || '';
            if (lowerHeader.includes('website') || lowerHeader.includes('domain')) return g.website || '';
            if (lowerHeader.includes('youtube') || lowerHeader.includes('yt')) return g.youtube || '';
            if (lowerHeader.includes('linkedin')) return g.linkedin || '';
            return '';
          });
        });
      } else {
        ytHeaders = [
          'Set Name',
          'Company',
          'Website',
          'YouTube',
          'LinkedIn',
          'Potential',
          'Notes',
        ];
        ytDataRows = exportTargets.map((g) => {
          const potLabel = POTENTIAL_OPTIONS.find((p) => p.value === (g.potential || 'unmapped'))?.label || 'Unmapped';
          return [
            g.set_name || '',
            g.company || g.name || '',
            g.website || '',
            g.youtube || '',
            g.linkedin || '',
            potLabel,
            g.notes || '',
          ];
        });
      }

      const prefix = selectedIds.length > 0 ? `selected_${selectedIds.length}_` : '';
      const baseName =
        selectedSetId !== 'all' && activeSetName
          ? `greenroom_yt_sorting_${prefix}${activeSetName.toLowerCase().replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}`
          : `greenroom_yt_sorting_${prefix}leads_${new Date().toISOString().slice(0, 10)}`;

      return { headers: ytHeaders, dataRows: ytDataRows, baseName, count: exportTargets.length };
    }

    const headers = [
      'Set Name',
      'Name',
      'Company',
      'Designation',
      'Email',
      'Website',
      'YouTube',
      'LinkedIn',
      'ICP Tier',
      'Strategy',
      'Mail Status',
      'LinkedIn Status',
      'Email Touches (Count)',
      'LinkedIn Touches (Count)',
      'Notes',
    ];

    const dataRows = exportTargets.map((g) => {
      const emailTouchCount = (g.touches || []).filter((t) => t && t.trim().length > 0).length;
      const linkedinTouchCount = (g.linkedin_touches || []).filter((t) => t && t.trim().length > 0).length;
      return [
        g.set_name || '',
        g.name || '',
        g.company || '',
        g.role || '',
        g.email || '',
        g.website || '',
        g.youtube || '',
        g.linkedin || '',
        g.icp_tier || '',
        g.outreach_channel || '',
        g.status || 'new',
        g.linkedin_status || 'new',
        emailTouchCount.toString(),
        linkedinTouchCount.toString(),
        g.notes || '',
      ];
    });

    const prefix = selectedIds.length > 0 ? `selected_${selectedIds.length}_` : '';
    const baseName =
      selectedSetId !== 'all' && activeSetName
        ? `greenroom_${prefix}${activeSetName.toLowerCase().replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}`
        : `greenroom_${prefix}leads_${new Date().toISOString().slice(0, 10)}`;

    return { headers, dataRows, baseName, count: exportTargets.length };
  };

  const handleExportExcel = (activeSetName: string) => {
    const { headers, dataRows, baseName } = getExportData(activeSetName);
    const worksheet = XLSX.utils.aoa_to_sheet([headers, ...dataRows]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Leads');
    XLSX.writeFile(workbook, `${baseName}.xlsx`);
  };

  const handleExportCSV = (activeSetName: string) => {
    const { headers, dataRows, baseName } = getExportData(activeSetName);
    const csvContent = [
      headers.map((h) => `"${String(h ?? '').replace(/"/g, '""')}"`).join(','),
      ...dataRows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `${baseName}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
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
  };
}
