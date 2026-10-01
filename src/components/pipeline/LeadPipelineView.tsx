'use client';

import React, { useState, useEffect, useTransition, useMemo, useRef } from 'react';
import { Guest } from '@/types/crm';
import {
  ICP_TIERS,
  OUTREACH_CHANNELS,
  LEAD_STATUSES,
  EDITOR_LEAD_STATUSES,
  PIPELINE_TABS,
  isUnavailableText,
  sanitizeUrlValue,
  isValidUrlValue,
} from '@/lib/constants';
import {
  createGuestAction,
  updateGuestAction,
  deleteGuestAction,
  bulkDeleteGuestsAction,
  bulkUpdateGuestsAction,
  bulkImportGuestsAction,
  createLeadSetAction,
  updateLeadSetAction,
  deleteLeadSetAction,
} from '@/actions/guests';
import AddLeadModal from './AddLeadModal';
import ManageEmailsModal from './ManageEmailsModal';
import CreateSetModal from './CreateSetModal';
import SetDetailsModal from './SetDetailsModal';
import LeadNotesModal from './LeadNotesModal';
import LeadLinksModal from './LeadLinksModal';
import TouchesTracker from './TouchesTracker';
import CustomDropdown from './CustomDropdown';
import ConfirmModal, { ConfirmModalAction } from '@/components/common/ConfirmModal';
import * as XLSX from 'xlsx';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faPlus,
  faMagnifyingGlass,
  faArrowDown,
  faArrowUp,
  faTrashCan,
  faGlobe,
  faEnvelope,
  faCopy,
  faCheck,
  faUsers,
  faPaperPlane,
  faCalendarCheck,
  faComments,
  faCircleCheck,
  faCircleXmark,
  faLayerGroup,
  faBolt,
  faClock,
  faChevronLeft,
  faChevronRight,
  faFolderPlus,
  faGear,
  faInfoCircle,
  faNoteSticky,
  faXmark,
  faLink,
  faArrowUpRightFromSquare,
  faUserTie,
  faFileExcel,
  faFileCsv,
} from '@fortawesome/free-solid-svg-icons';
import {
  faYoutube,
  faLinkedin,
} from '@fortawesome/free-brands-svg-icons';
import { LeadSet, UserRole } from '@/types/crm';

interface LeadPipelineProps {
  initialGuests: Guest[];
  initialSets?: LeadSet[];
  currentUserRole?: UserRole;
  isEditorPipeline?: boolean;
  editorsList?: { id: string; name: string }[];
}

export default function LeadPipelineView({
  initialGuests,
  initialSets = [],
  currentUserRole = 'agency_owner',
  isEditorPipeline = false,
  editorsList = [],
}: LeadPipelineProps) {
  const isActualEditor = currentUserRole === 'editor' || currentUserRole === 'manager' || currentUserRole === 'client';
  const isEditorView = isActualEditor || isEditorPipeline;
  // If owner/admin is viewing editor pipeline, the entire editor table (status, assignment, links, notes, emails) is strictly read-only
  const isReadOnlyEditorTable = !isActualEditor && isEditorPipeline;
  const canManageLeads = !isActualEditor && !isEditorPipeline; // Only Admin on Outreach pipeline can create/delete leads
  const activeStatuses = isEditorView ? EDITOR_LEAD_STATUSES : LEAD_STATUSES;

  const [guests, setGuests] = useState<Guest[]>(initialGuests);
  const [sets, setSets] = useState<LeadSet[]>(initialSets);
  const [selectedSetId, setSelectedSetId] = useState<string>('all');
  const [activeTab, setActiveTab] = useState<string>(isEditorView ? 'sample' : 'all');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [icpFilter, setIcpFilter] = useState('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isCreateSetModalOpen, setIsCreateSetModalOpen] = useState(false);
  const [isSetDetailsModalOpen, setIsSetDetailsModalOpen] = useState(false);
  const [editingEmailsLead, setEditingEmailsLead] = useState<Guest | null>(null);
  const [editingNotesLead, setEditingNotesLead] = useState<Guest | null>(null);
  const [editingLinksLead, setEditingLinksLead] = useState<Guest | null>(null);
  const [copiedEmailId, setCopiedEmailId] = useState<string | null>(null);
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

  const [isAddLeadDropdownOpen, setIsAddLeadDropdownOpen] = useState(false);
  const [isExportDropdownOpen, setIsExportDropdownOpen] = useState(false);
  const addLeadDropdownRef = useRef<HTMLDivElement>(null);
  const exportDropdownRef = useRef<HTMLDivElement>(null);
  const bulkImportInputRef = useRef<HTMLInputElement>(null);

  // Sync state with server-revalidated props without losing order or pending in-flight updates
  useEffect(() => {
    setGuests((prev) => {
      if (prev.length === 0) return initialGuests;
      const initialMap = new Map(initialGuests.map((g) => [g.id, g]));
      // Keep existing ordering and merge any updated fields from server
      const updated = prev.map((g) => {
        const serverGuest = initialMap.get(g.id);
        return serverGuest ? { ...serverGuest, ...g, status: serverGuest.status, linkedin_status: serverGuest.linkedin_status, touches: serverGuest.touches, linkedin_touches: serverGuest.linkedin_touches, icp_tier: serverGuest.icp_tier, outreach_channel: serverGuest.outreach_channel, assigned_to: serverGuest.assigned_to, assigned_name: serverGuest.assigned_name, notes: serverGuest.notes, episode_link: serverGuest.episode_link } : g;
      });
      // Append any new leads that weren't in prev (e.g. created on another client/tab)
      const existingIds = new Set(prev.map((g) => g.id));
      const newlyAdded = initialGuests.filter((g) => !existingIds.has(g.id));
      return newlyAdded.length > 0 ? [...newlyAdded, ...updated] : updated;
    });
  }, [initialGuests]);

  useEffect(() => {
    setSets(initialSets);
  }, [initialSets]);

  // Key storage namespace based on view
  const storageKey = isEditorView ? 'greenroom_editor_selected_set_id' : 'greenroom_selected_set_id';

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

  // Update selectedSetId helper with localStorage persistence and transition wrapping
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

  // Switch tabs smoothly with transition
  const handleTabChange = (newTab: string) => {
    startTransition(() => {
      setActiveTab(newTab);
    });
  };

  // In-app modal confirmation & notification state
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

  // Base dataset visible for the current role / view
  const baseVisibleGuests = useMemo(() => {
    if (isEditorView) {
      return guests.filter((g) => g.outreach_channel === 'sample');
    }
    return guests;
  }, [guests, isEditorView]);

  // Filtered leads
  const filteredGuests = useMemo(() => {
    return baseVisibleGuests.filter((guest) => {
      // Set Filter
      if (selectedSetId !== 'all') {
        if (selectedSetId === 'unassigned') {
          if (guest.set_id) return false;
        } else if (guest.set_id !== selectedSetId) {
          return false;
        }
      }
      // Tab filter (Outreach strategy)
      if (activeTab !== 'all' && guest.outreach_channel !== activeTab) {
        return false;
      }
      // Status filter
      if (statusFilter !== 'all' && guest.status !== statusFilter) {
        return false;
      }
      // ICP filter
      if (icpFilter !== 'all' && guest.icp_tier !== icpFilter) {
        return false;
      }
      // Search query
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
  }, [baseVisibleGuests, selectedSetId, activeTab, statusFilter, icpFilter, searchQuery]);

  // Reset page when filters change
  React.useEffect(() => {
    setCurrentPage(1);
  }, [selectedSetId, activeTab, statusFilter, icpFilter, searchQuery]);

  // Paginated leads
  const totalPages = Math.ceil(filteredGuests.length / PAGE_SIZE) || 1;
  const paginatedGuests = useMemo(() => {
    const startIndex = (currentPage - 1) * PAGE_SIZE;
    return filteredGuests.slice(startIndex, startIndex + PAGE_SIZE);
  }, [filteredGuests, currentPage]);

  // Handle Create Lead Set (with optional CSV/Excel bulk import)
  const handleCreateSet = async (setName: string, creatorName?: string, file?: File) => {
    setLoadingOperation({
      type: 'create_set',
      message: file ? `Creating set "${setName}" and importing leads...` : `Creating lead set "${setName}"...`,
    });
    startTransition(async () => {
      try {
        const res = await createLeadSetAction(setName, creatorName, nextSetNumber);
        if (res.success && res.data) {
          const newSet = res.data as LeadSet;
          setSets((prev) => [newSet, ...prev]);
          handleSelectSet(newSet.id);
          if (!file) {
            showToast(`Lead set "${newSet.set_name}" created successfully!`, 'success');
          }
          // If a file was attached, import leads into the newly created set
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

  // Close Add Lead and Export dropdowns when clicking outside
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

  // Handle bulk CSV/Excel import from the Add Lead dropdown
  const handleBulkImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      importLeadsFromFile(file);
    }
    e.target.value = '';
  };

  // Handle Update / Rename Lead Set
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

  // Execute Set Deletion
  const executeDeleteSet = (setId: string, deleteLeadsAlso: boolean) => {
    const targetSet = sets.find((s) => s.id === setId);
    const setName = targetSet?.set_name || 'set';
    // Check if any leads in this set are ongoing or edited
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
            // Remove only non-locked leads; unassign locked leads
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

  // Handle Delete Lead Set with Custom Modal Dialog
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

  // Next set number calculation
  const nextSetNumber = useMemo(() => {
    if (sets.length === 0) return 1;
    const maxNum = Math.max(...sets.map((s) => s.set_number || 0));
    return maxNum + 1;
  }, [sets]);

  // Handle Add Lead
  const handleAddLead = async (formData: Record<string, unknown>) => {
    startTransition(async () => {
      const res = await createGuestAction(formData as Partial<Guest>);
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

  // Handle Inline Update for a single lead
  // Internal core update execution
  const executeFieldUpdate = (
    guestId: string,
    field: keyof Guest,
    value: unknown,
    resetTouches: boolean = false
  ) => {
    const currentGuest = guests.find((g) => g.id === guestId);

    // If setting status to 'converted', 'rejected', or 'meeting' in either Mail or LinkedIn status, sync both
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

    // When resetting to 'new', clear the corresponding channel's follow-up touches
    if (resetTouches) {
      if (field === 'status') {
        patchPayload.touches = [];
      } else if (field === 'linkedin_status') {
        patchPayload.linkedin_touches = [];
      }
    } else if (!isEditorView && value === 'sent') {
      // Auto-set first follow-up button if status is changed to 'sent' and first touch is not yet logged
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

    // Optimistic update for the edited lead only
    setGuests((prev) =>
      prev.map((g) => (g.id === guestId ? { ...g, ...patchPayload } : g))
    );

    // Touch set modified time for affected sets
    if (currentGuest?.set_id) {
      setSets((prev) =>
        prev.map((s) => (s.id === currentGuest.set_id ? { ...s, updated_at: nowIso } : s))
      );
    }

    startTransition(async () => {
      await updateGuestAction(guestId, patchPayload);
    });
  };

  // Handle Inline Update for a single lead (with confirmation when resetting to 'New')
  const handleUpdateField = async (
    guestId: string,
    field: keyof Guest,
    value: unknown
  ) => {
    const currentGuest = guests.find((g) => g.id === guestId);

    // Guard: If editing status is 'ongoing' or 'edited', strategy cannot be changed away from 'sample' (Sample edit)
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

    // Check if user is resetting an active Mail or LinkedIn status back to 'new'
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

      // Only show confirmation if currently not 'new' or if follow-up touches already exist
      if (currentStatus && currentStatus !== 'new' || touchesCount > 0) {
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

  // Execute Single Lead Deletion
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

  // Handle Delete Lead with Confirmation Modal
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

  // Execute Bulk Delete
  const executeBulkDelete = (idsToDelete: string[]) => {
    // Exclude any leads that are ongoing or edited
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

  // Handle Bulk Delete with Confirmation Modal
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

  // Select all / deselect all filtered leads
  const isAllFilteredSelected =
    filteredGuests.length > 0 && filteredGuests.every((g) => selectedIds.includes(g.id));
  const isSomeFilteredSelected =
    filteredGuests.length > 0 &&
    filteredGuests.some((g) => selectedIds.includes(g.id)) &&
    !isAllFilteredSelected;

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      // Add all filtered guest IDs to selection (preserving any previously selected that might be filtered)
      const allFilteredIds = filteredGuests.map((g) => g.id);
      setSelectedIds((prev) => Array.from(new Set([...prev, ...allFilteredIds])));
    } else {
      // Deselect all filtered guests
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

  // Export Data Builder (Shared between CSV and Excel, supports selected rows export)
  const getExportData = () => {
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

    // If rows are selected, export only the selected leads from filtered view (or all guests)
    const exportTargets =
      selectedIds.length > 0
        ? guests.filter((g) => selectedIds.includes(g.id))
        : filteredGuests;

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

  // Export to Excel (.xlsx)
  const handleExportExcel = () => {
    const { headers, dataRows, baseName } = getExportData();
    const worksheet = XLSX.utils.aoa_to_sheet([headers, ...dataRows]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Leads');
    XLSX.writeFile(workbook, `${baseName}.xlsx`);
    setIsExportDropdownOpen(false);
  };

  // Export to CSV
  const handleExportCSV = () => {
    const { headers, dataRows, baseName } = getExportData();
    const csvContent = [
      headers.map((h) => `"${h.replace(/"/g, '""')}"`).join(','),
      ...dataRows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `${baseName}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setIsExportDropdownOpen(false);
  };

  // Robust Quote-Aware CSV Parser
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

  // Unified File Importer (Supports .csv, .xlsx, .xls)
  const importLeadsFromFile = (
    file: File,
    overrideSetInfo?: { setId: string; setName: string; setNumber?: number | null }
  ) => {
    const fileName = file.name.toLowerCase();
    const isExcel = fileName.endsWith('.xlsx') || fileName.endsWith('.xls');

    const processRows = (parsedRows: string[][]) => {
      if (parsedRows.length === 0) return;

      const sanitizeLink = (val: unknown): string => {
        if (!val) return '';
        const trimmed = String(val).trim();
        const lower = trimmed.toLowerCase();
        if (
          lower === 'no' ||
          lower === 'none' ||
          lower === 'n/a' ||
          lower === 'na' ||
          lower === 'nil' ||
          lower === '-' ||
          lower === '--' ||
          lower === 'null' ||
          lower === 'undefined'
        ) {
          return '';
        }
        return trimmed;
      };

      // Header matching helper
      const headers = parsedRows[0].map((s) => String(s || '').trim().toLowerCase());
      const findColIdx = (keywords: string[], excludeKeywords: string[] = []): number => {
        return headers.findIndex((h) => {
          if (!h) return false;
          const matches = keywords.some((k) => h === k || h.includes(k));
          const excluded = excludeKeywords.some((e) => h.includes(e));
          return matches && !excluded;
        });
      };

      // Determine column indices from headers (Universal Scraper & CRM mapping)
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

      // Check if first row is indeed a header row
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

      dataRows.forEach((r) => {
        // Resolve values by mapped header index, or fallback to positional defaults / content scan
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

        // If headers weren't found or columns were unmapped, scan row cells by content patterns
        if (!email || !linkedin || !website || !youtube) {
          r.forEach((rawCell, cIdx) => {
            const cell = String(rawCell || '').trim();
            if (!cell || isUnavailableText(cell)) return;

            // Content-based Email identification
            if (!email && isLikelyEmail(cell)) {
              email = cell;
              return;
            }

            // Content-based LinkedIn identification
            if (!linkedin && isLikelyLinkedIn(cell)) {
              linkedin = cell;
              return;
            }

            // Content-based YouTube identification
            if (!youtube && isLikelyYouTube(cell)) {
              youtube = cell;
              return;
            }

            // Fallback for unmapped positional slots if no headers matched at all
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
            const res = await bulkImportGuestsAction(parsedLeads, setInfo);
            if (res.success) {
              if (res.data && res.data.length > 0) {
                setGuests((prev) => [...(res.data as Guest[]), ...prev]);
              } else {
                // Fallback optimistic insertion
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
                  touches: [],
                  notes: pl.notes || '',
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

  // Pipeline KPI Metrics Computation (Scoped to Active Set View)
  const metrics = useMemo(() => {
    // Determine scope of leads based on selected set
    let scopedGuests = selectedSetId === 'all'
      ? guests
      : selectedSetId === 'unassigned'
        ? guests.filter((g) => !g.set_id)
        : guests.filter((g) => g.set_id === selectedSetId);

    if (isEditorView) {
      scopedGuests = scopedGuests.filter((g) => g.outreach_channel === 'sample');
    }

    const total = scopedGuests.length;
    // Status is a continuous pipeline: once outreach starts ('sent', 'in-talk', 'meeting', 'converted', 'rejected')
    // or touches exist, it counts towards Mail Sent / LinkedIn DMs.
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

    // Leads where Mail was sent but LinkedIn DM is pending (not yet sent)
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

    // Helper to check if a due date is today or in the past (past due)
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    const EMAIL_GAPS = [0, 2, 6, 13, 20];
    const LINKEDIN_GAPS = [0, 3, 7];

    const isMailFollowUpDue = (g: Guest) => {
      const isTerminal = g.status === 'converted' || g.status === 'closed' || g.status === 'rejected' || g.status === 'passed';
      if (isTerminal) return false;

      const touches = g.touches || [];
      // Find the last completed touch index
      let lastLoggedIdx = -1;
      for (let i = touches.length - 1; i >= 0; i--) {
        if (touches[i] && touches[i].trim().length > 0) {
          lastLoggedIdx = i;
          break;
        }
      }

      // If no touches logged or all 5 touches completed, no pending follow-up
      if (lastLoggedIdx === -1 || lastLoggedIdx >= 4) return false;

      const lastDate = new Date(touches[lastLoggedIdx]);
      if (isNaN(lastDate.getTime())) return false;

      const nextStepIdx = lastLoggedIdx + 1;
      const daysFromLast = EMAIL_GAPS[nextStepIdx] - EMAIL_GAPS[lastLoggedIdx];
      const nextDueDate = new Date(lastDate);
      nextDueDate.setDate(nextDueDate.getDate() + daysFromLast);

      // Due if the scheduled date is today or in the past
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

      // If no touches logged or all 3 touches completed, no pending follow-up
      if (lastLoggedIdx === -1 || lastLoggedIdx >= 2) return false;

      const lastDate = new Date(liTouches[lastLoggedIdx]);
      if (isNaN(lastDate.getTime())) return false;

      const nextStepIdx = lastLoggedIdx + 1;
      const daysFromLast = LINKEDIN_GAPS[nextStepIdx] - LINKEDIN_GAPS[lastLoggedIdx];
      const nextDueDate = new Date(lastDate);
      nextDueDate.setDate(nextDueDate.getDate() + daysFromLast);

      // Due if the scheduled date is today or in the past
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

  const activeSet = useMemo(() => {
    if (selectedSetId === 'all' || selectedSetId === 'unassigned') return null;
    return sets.find((set) => set.id === selectedSetId) || null;
  }, [selectedSetId, sets]);

  const activeSetName = useMemo(() => {
    if (selectedSetId === 'all') return 'All Leads';
    if (selectedSetId === 'unassigned') return 'Unassigned Leads';
    if (!activeSet) return 'Selected Set';
    return activeSet.set_name || `Set #${activeSet.set_number}`;
  }, [selectedSetId, activeSet]);

  const activeSetOwner = useMemo(() => {
    if (activeSet?.creator_name?.trim()) return activeSet.creator_name.trim();
    if (selectedSetId === 'all') return 'Master View';
    if (selectedSetId === 'unassigned') return 'Unassigned';
    return 'Agency Admin';
  }, [activeSet, selectedSetId]);

  const activeSetDates = useMemo(() => {
    const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const fmt = (dStr?: string) => {
      if (!dStr) return null;
      try {
        const d = new Date(dStr);
        if (isNaN(d.getTime())) return null;
        const month = MONTHS[d.getUTCMonth()];
        const day = d.getUTCDate();
        const year = d.getUTCFullYear();
        return `${month} ${day}, ${year}`;
      } catch {
        return null;
      }
    };

    if (activeSet) {
      return {
        created: fmt(activeSet.created_at) || 'Recently',
        updated: fmt(activeSet.updated_at) || fmt(activeSet.created_at) || 'Recently',
      };
    }

    // Master View / Unassigned / Default: compute from guests
    const scoped =
      selectedSetId === 'unassigned'
        ? guests.filter((g) => !g.set_id)
        : guests;

    if (scoped.length === 0) {
      return { created: '—', updated: '—' };
    }

    const createdTimes = scoped.map((g) => new Date(g.created_at).getTime()).filter((t) => !isNaN(t));
    const updatedTimes = scoped.map((g) => new Date(g.updated_at || g.created_at).getTime()).filter((t) => !isNaN(t));

    const earliestCreated = createdTimes.length > 0 ? fmt(new Date(Math.min(...createdTimes)).toISOString()) : '—';
    const latestUpdated = updatedTimes.length > 0 ? fmt(new Date(Math.max(...updatedTimes)).toISOString()) : '—';

    return {
      created: earliestCreated || '—',
      updated: latestUpdated || '—',
    };
  }, [activeSet, selectedSetId, guests]);

  const pipelineCards = [
    {
      title: 'Sheet Owner',
      value: activeSetOwner,
      subtitle: (
        <span className="flex flex-col gap-0.5 text-[10px] leading-tight mt-0.5">
          <span className="text-[var(--text-secondary)] font-medium truncate">{activeSetName}</span>
          <span className="text-[var(--text-muted)] flex items-center gap-1">
            <span>Created: <strong className="text-[var(--text-secondary)]">{activeSetDates.created}</strong></span>
            <span>·</span>
            <span>Updated: <strong className="text-[var(--color-primary)]">{activeSetDates.updated}</strong></span>
          </span>
        </span>
      ),
      icon: faUserTie,
      color: 'var(--color-primary)',
      bg: 'var(--color-primary-subtle)',
    },
    {
      title: activeSetName,
      value: metrics.total,
      subtitle: null,
      icon: faUsers,
      color: 'var(--color-primary)',
      bg: 'var(--color-primary-subtle)',
      isCompact: true,
    },
    {
      isStackedOutreachGroup: true,
      cards: [
        {
          title: 'Mail Sent',
          value: metrics.mailSent,
          icon: faEnvelope,
          iconColor: '#ea4335',
          iconBg: 'rgba(234, 67, 53, 0.1)',
        },
        {
          title: 'LinkedIn DMs',
          value: metrics.linkedinSent,
          icon: faLinkedin,
          iconColor: '#0a66c2',
          iconBg: 'rgba(10, 102, 194, 0.1)',
        },
      ],
    },
    {
      title: 'LinkedIn DMs Pending',
      value: metrics.mailSentNotLinkedin,
      subtitle: metrics.mailSentNotLinkedin > 0 ? 'Mail sent · DM needed' : 'All mailed DM-synced',
      icon: faLinkedin,
      color: '#0a66c2',
      bg: 'rgba(10, 102, 194, 0.1)',
    },
    {
      isStackedOutreachGroup: true,
      cards: [
        {
          title: 'Follow-up dues Mail',
          value: metrics.mailFollowUpPending,
          icon: faEnvelope,
          iconColor: '#f59e0b',
          iconBg: 'rgba(245, 158, 11, 0.1)',
        },
        {
          title: 'Follow-up dues LinkedIn',
          value: metrics.linkedinFollowUpPending,
          icon: faLinkedin,
          iconColor: '#3b82f6',
          iconBg: 'rgba(59, 130, 246, 0.1)',
        },
      ],
    },
    {
      isStackedOutreachGroup: true,
      cards: [
        {
          title: 'In Talk',
          value: metrics.inTalk,
          icon: faComments,
          iconColor: '#eab308',
          iconBg: 'rgba(234, 179, 8, 0.12)',
        },
        {
          title: 'Meeting Set',
          value: metrics.meetings,
          icon: faCalendarCheck,
          iconColor: '#f97316',
          iconBg: 'rgba(249, 115, 22, 0.12)',
        },
      ],
    },
    {
      isStackedOutreachGroup: true,
      cards: [
        {
          title: 'Converted',
          value: metrics.converted,
          icon: faCircleCheck,
          iconColor: '#10b981',
          iconBg: 'rgba(16, 185, 129, 0.12)',
        },
        {
          title: 'Rejected',
          value: metrics.rejected,
          icon: faCircleXmark,
          iconColor: '#ef4444',
          iconBg: 'rgba(239, 68, 68, 0.12)',
        },
      ],
    },
  ];

  return (
    <div className="space-y-4 w-full min-w-0 relative">
      {/* Active Async Operation Centered Backdrop Loader */}
      {loadingOperation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20 backdrop-blur-[2px] animate-in fade-in duration-150 pointer-events-none">
          <div
            className="p-4 rounded-full border shadow-2xl flex items-center justify-center animate-in zoom-in-95 duration-150"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              boxShadow: '0 12px 36px -4px rgba(0, 0, 0, 0.3)',
            }}
          >
            <div
              className="w-9 h-9 rounded-full border-[3px] border-t-transparent animate-spin"
              style={{
                borderColor: 'var(--border-subtle)',
                borderTopColor: 'var(--color-primary)',
              }}
            />
          </div>
        </div>
      )}

      {/* 0. Top Pipeline Metric Cards */}
      <div className="flex flex-wrap items-stretch gap-2.5 sm:gap-3">
        {pipelineCards.map((cardItem, idx) => {
          if ('isStackedOutreachGroup' in cardItem && cardItem.isStackedOutreachGroup && cardItem.cards) {
            return (
              <div key={idx} className="flex-1 min-w-[140px] flex flex-col gap-1.5 justify-between">
                {cardItem.cards.map((subCard, subIdx) => (
                  <div
                    key={subIdx}
                    className="border px-3 py-1.5 flex-1 flex items-center justify-between transition-all hover:shadow-xs"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                      borderRadius: 'var(--radius-lg)',
                      boxShadow: 'var(--shadow-sm)',
                    }}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <div
                        className="w-6 h-6 rounded-[var(--radius-md)] flex items-center justify-center flex-none"
                        style={{
                          backgroundColor: subCard.iconBg,
                          color: subCard.iconColor,
                        }}
                      >
                        <FontAwesomeIcon icon={subCard.icon} className="w-2.5 h-2.5" />
                      </div>
                      <span
                        className="truncate text-[11px] font-semibold text-[var(--text-secondary)]"
                        title={subCard.title}
                      >
                        {subCard.title}
                      </span>
                    </div>
                    <span
                      className="text-base font-extrabold text-[var(--text-primary)] ml-2 leading-none"
                      style={{ letterSpacing: '-0.02em' }}
                    >
                      {subCard.value}
                    </span>
                  </div>
                ))}
              </div>
            );
          }

          const card = cardItem as {
            title: string;
            value: string | number;
            subtitle?: React.ReactNode;
            icon: any;
            color: string;
            bg: string;
            isCompact?: boolean;
          };

          const isCompact = card.isCompact || card.title === activeSetName;
          return (
            <div
              key={idx}
              className={`border p-3 flex flex-col justify-between transition-all hover:shadow-xs ${isCompact
                  ? 'flex-1 min-w-[110px] max-w-[140px]'
                  : 'flex-1 min-w-[150px]'
                }`}
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                borderRadius: 'var(--radius-lg)',
                boxShadow: 'var(--shadow-sm)',
              }}
            >
              <div className="flex items-center justify-between gap-1">
                <span
                  className="truncate"
                  style={{
                    fontSize: 'var(--text-xs)',
                    fontWeight: 'var(--font-semibold)',
                    color: 'var(--text-secondary)',
                  }}
                  title={typeof card.title === 'string' ? card.title : ''}
                >
                  {card.title}
                </span>
                <div
                  className="w-6 h-6 rounded-[var(--radius-md)] flex items-center justify-center flex-none"
                  style={{
                    backgroundColor: card.bg,
                    color: card.color,
                  }}
                >
                  <FontAwesomeIcon icon={card.icon} className="w-2.5 h-2.5" />
                </div>
              </div>

              <div className="mt-1.5">
                <div
                  style={{
                    fontSize: 'var(--text-xl)',
                    fontWeight: 'var(--font-extrabold)',
                    color: 'var(--text-primary)',
                    letterSpacing: '-0.02em',
                    lineHeight: '1.1',
                  }}
                >
                  {card.value}
                </div>
                {card.subtitle && (
                  <div
                    className="mt-1 truncate"
                    style={{
                      fontSize: '11px',
                      fontWeight: 'var(--font-medium)',
                      color: 'var(--text-muted)',
                    }}
                  >
                    {card.subtitle}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* 1. Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2">
        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
          {/* Bulk Batch Actions (Visible when leads are selected - Delete only) */}
          {selectedIds.length > 0 && (
            <div className="flex items-center gap-2 p-1 px-2 border rounded-[var(--radius-md)] bg-[var(--color-primary-subtle)] animate-in fade-in" style={{ borderColor: 'var(--color-primary)' }}>
              <span className="text-[11px] font-bold" style={{ color: 'var(--color-primary)' }}>
                {selectedIds.length} Selected:
              </span>

              {/* Bulk Delete Button */}
              {canManageLeads && (
                <button
                  type="button"
                  onClick={handleBulkDelete}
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
                onClick={handleClearSelection}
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
                  { value: 'all', label: `All Sets (${guests.length})` },
                  { value: 'unassigned', label: 'Unassigned Leads' },
                  ...sets.map((s) => ({
                    value: s.id,
                    label: `${s.set_name} (${guests.filter((g) => g.set_id === s.id).length})`,
                  })),
                ]}
                onChange={(val) => handleSelectSet(val)}
                width="clamp(120px, 10vw, 160px)"
              />

              <button
                type="button"
                onClick={() => setIsCreateSetModalOpen(true)}
                className="flex items-center gap-1 px-2.5 py-1.5 border rounded-[var(--radius-md)] text-xs font-semibold cursor-pointer transition-colors hover:bg-[var(--color-primary-subtle)]"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--color-primary)',
                }}
                title="Create New Set / Group"
              >
                <FontAwesomeIcon icon={faFolderPlus} className="w-3 h-3" />
                <span className="hidden sm:inline">New Set</span>
              </button>

              {/* Set Info & Edit Button (Visible when a custom set is selected) */}
              {selectedSetId !== 'all' && selectedSetId !== 'unassigned' && (
                <button
                  type="button"
                  onClick={() => setIsSetDetailsModalOpen(true)}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 border rounded-[var(--radius-md)] text-xs font-semibold cursor-pointer transition-colors hover:bg-[var(--color-primary-subtle)]"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--color-primary)',
                  }}
                  title="View Set Details & Rename"
                >
                  <FontAwesomeIcon icon={faGear} style={{ width: '12px', height: '12px' }} />
                  <span className="hidden sm:inline">Set Info</span>
                </button>
              )}

              {/* Delete Set Button (Visible when a custom set is selected) */}
              {selectedSetId !== 'all' && selectedSetId !== 'unassigned' && (
                <button
                  type="button"
                  onClick={() => handleDeleteSet(selectedSetId)}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 border rounded-[var(--radius-md)] text-xs font-semibold cursor-pointer transition-colors hover:bg-[var(--bg-surface-hover)]"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-secondary)',
                  }}
                  title="Delete this Set"
                >
                  <FontAwesomeIcon icon={faTrashCan} style={{ width: '12px', height: '12px' }} />
                  <span className="hidden sm:inline">Delete Set</span>
                </button>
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

            {/* Export dropdown menu */}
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
                  onClick={handleExportExcel}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs font-semibold rounded-[var(--radius-md)] cursor-pointer transition-all hover:bg-[var(--bg-surface-hover)] text-left"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <FontAwesomeIcon icon={faFileExcel} className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
                  <span>Excel (.xlsx)</span>
                </button>

                <button
                  type="button"
                  onClick={handleExportCSV}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs font-semibold rounded-[var(--radius-md)] cursor-pointer transition-all hover:bg-[var(--bg-surface-hover)] text-left"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <FontAwesomeIcon icon={faFileCsv} className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 flex-shrink-0" />
                  <span>CSV (.csv)</span>
                </button>
              </div>
            )}
          </div>

          {/* Add Lead — Split Dropdown */}
          {canManageLeads && (
            <div ref={addLeadDropdownRef} className="relative">
              {/* Hidden bulk file input (Supports CSV & Excel) */}
              <input
                ref={bulkImportInputRef}
                type="file"
                accept=".csv, .xlsx, .xls, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel"
                onChange={handleBulkImportFile}
                className="hidden"
              />

              {/* Main button — opens dropdown */}
              <button
                type="button"
                onClick={() => setIsAddLeadDropdownOpen((prev) => !prev)}
                className="flex items-center justify-center px-3.5 py-1.5 rounded-[var(--radius-md)] text-xs font-bold text-white cursor-pointer transition-all hover:brightness-110 shadow-sm"
                style={{ backgroundColor: 'var(--color-primary)' }}
              >
                <span>Add Lead</span>
              </button>

              {/* Dropdown menu */}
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
                    onClick={() => { setIsAddModalOpen(true); setIsAddLeadDropdownOpen(false); }}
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

      {/* 2. Strategy Tabs & Filter Bar with Pagination */}
      <div
        className="flex flex-col lg:flex-row lg:items-center justify-between gap-2 p-2 border rounded-[var(--radius-lg)]"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {/* Strategy Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto min-w-0 py-0.5 no-scrollbar">
          {(isEditorView ? PIPELINE_TABS.filter(t => t.value === 'sample') : PIPELINE_TABS).map((tab) => {
            const isActive = activeTab === tab.value;
            // Scope leads to the selected set first, then count per tab
            const setScoped =
              selectedSetId === 'all'
                ? guests
                : selectedSetId === 'unassigned'
                  ? guests.filter((g) => !g.set_id)
                  : guests.filter((g) => g.set_id === selectedSetId);

            const tabCount =
              tab.value === 'all'
                ? setScoped.length
                : setScoped.filter((g) => g.outreach_channel === tab.value).length;

            return (
              <button
                key={tab.value}
                onClick={() => handleTabChange(tab.value)}
                className="h-6 sm:h-7 flex items-center gap-1 px-2 text-[11px] font-semibold rounded-[var(--radius-sm)] transition-all cursor-pointer whitespace-nowrap flex-shrink-0"
                style={{
                  backgroundColor: isActive ? 'var(--color-primary-subtle)' : 'transparent',
                  color: isActive ? 'var(--color-primary)' : 'var(--text-secondary)',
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
          })}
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
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter leads..."
              className="bg-transparent text-[11px] focus:outline-none w-full"
              style={{ color: 'var(--text-primary)' }}
            />
          </div>

          {/* Status Select */}
          <CustomDropdown
            value={statusFilter}
            options={[
              { value: 'all', label: 'All Statuses' },
              ...activeStatuses,
            ]}
            onChange={(val) => setStatusFilter(val)}
            width="105px"
          />

          {/* ICP Select */}
          {!isEditorView && (
            <CustomDropdown
              value={icpFilter}
              options={[
                { value: 'all', label: 'All ICP Tiers' },
                ...ICP_TIERS,
              ]}
              onChange={(val) => setIcpFilter(val)}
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
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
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
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="h-5 w-5 flex items-center justify-center rounded text-[10px] disabled:opacity-30 disabled:cursor-not-allowed hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
              style={{ color: 'var(--text-secondary)' }}
              title="Next 20 rows"
            >
              <FontAwesomeIcon icon={faChevronRight} className="w-2 h-2" />
            </button>
          </div>
        </div>
      </div>

      {/* 3. Interactive Leads Table */}
      <div
        className="border rounded-[var(--radius-lg)] overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="w-full">
          <table className="w-full text-left border-collapse table-auto" style={{ fontSize: 'clamp(9.5px, 0.25vw + 7.5px, 12px)' }}>
            <thead>
              <tr
                className="border-b"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-muted)',
                }}
              >
                <th className="py-2 px-1 sm:px-2 w-6 sm:w-8">
                  <input
                    type="checkbox"
                    ref={(el) => {
                      if (el) el.indeterminate = isSomeFilteredSelected;
                    }}
                    checked={isAllFilteredSelected}
                    onChange={handleSelectAll}
                    className="cursor-pointer"
                    title={isAllFilteredSelected ? "Deselect all visible" : "Select all visible"}
                  />
                </th>
                <th className="py-2 px-1 sm:px-2 font-bold hidden sm:table-cell">Company</th>
                <th className="py-2 px-1 sm:px-2 font-bold">Name</th>
                <th className="py-2 px-1 sm:px-2 font-bold hidden md:table-cell">Designation</th>
                <th className="py-2 px-1 sm:px-2 font-bold hidden lg:table-cell">Email</th>
                <th className="py-2 px-1 sm:px-2 font-bold">Socials</th>
                {!isEditorView && (
                  <th className="py-2 px-1 sm:px-2 font-bold hidden xl:table-cell">ICP Tier</th>
                )}
                {!isEditorView && (
                  <th className="py-2 px-1 sm:px-2 font-bold hidden lg:table-cell">Strategy</th>
                )}
                {isEditorView && (
                  <th className="py-2 px-1 sm:px-2 font-bold">Assigned</th>
                )}
                {isEditorView ? (
                  <th className="py-2 px-1 sm:px-2 font-bold">Edit Status</th>
                ) : (
                  <th className="py-2 px-1 sm:px-2 font-bold">Mail Status</th>
                )}
                {!isEditorView && (
                  <th className="py-2 px-1 sm:px-2 font-bold hidden md:table-cell">LinkedIn Status</th>
                )}
                {!isEditorView && (
                  <th className="py-2 px-1 sm:px-2 font-bold">Follow-ups</th>
                )}
                {isEditorView && (
                  <th className="py-2 px-1 sm:px-2 font-bold">Links</th>
                )}
                <th className="py-2 px-1 sm:px-2 font-bold hidden sm:table-cell">Notes</th>
                {!isEditorView && (
                  <th className="py-2 px-1 sm:px-2 font-bold text-right">Actions</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {paginatedGuests.length === 0 ? (
                <tr>
                  <td colSpan={12} className="p-8 text-center" style={{ color: 'var(--text-muted)' }}>
                    No leads found matching current filters. Click &quot;Add Lead&quot; to create your first prospect.
                  </td>
                </tr>
              ) : (
                paginatedGuests.map((guest) => {
                  const isSelected = selectedIds.includes(guest.id);
                  const currentStatus =
                    activeStatuses.find((s) => s.value === guest.status) || activeStatuses[0];

                  return (
                    <tr
                      key={guest.id}
                      className="transition-colors hover:bg-[var(--bg-surface-hover)]"
                      style={{
                        backgroundColor: isSelected ? 'var(--color-primary-subtle)' : 'transparent',
                      }}
                    >
                      {/* Select Checkbox */}
                      <td className="py-1.5 px-1 sm:px-2">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleSelectOne(guest.id)}
                          className="cursor-pointer"
                        />
                      </td>

                      {/* Company (Desktop/Tablet) */}
                      <td className="py-1.5 px-1 sm:px-2 hidden sm:table-cell">
                        <div
                          className="text-[var(--text-secondary)] font-medium leading-tight truncate"
                          style={{
                            fontSize: 'clamp(9px, 0.2vw + 7px, 11px)',
                            maxWidth: 'clamp(65px, 7.5vw, 105px)',
                          }}
                          title={guest.company || ''}
                        >
                          {guest.company || '—'}
                        </div>
                      </td>

                      {/* Name (+ sub-company on mobile) */}
                      <td className="py-1.5 px-1 sm:px-2">
                        <div
                          className="font-bold text-[var(--text-primary)] leading-tight truncate"
                          style={{
                            fontSize: 'clamp(10px, 0.25vw + 7.5px, 12px)',
                            maxWidth: 'clamp(70px, 8.5vw, 115px)',
                          }}
                          title={guest.name}
                        >
                          {guest.name}
                        </div>
                        <div
                          className="sm:hidden text-[var(--text-muted)] truncate"
                          style={{
                            fontSize: 'clamp(8.5px, 0.2vw + 6px, 9.5px)',
                            maxWidth: 'clamp(60px, 7.5vw, 95px)',
                          }}
                          title={guest.company || guest.role || ''}
                        >
                          {guest.company || guest.role || ''}
                        </div>
                      </td>

                      {/* Designation */}
                      <td className="py-1.5 px-1 sm:px-2 hidden md:table-cell">
                        <div
                          className="text-[var(--text-secondary)] font-medium leading-tight truncate"
                          style={{
                            fontSize: 'clamp(9px, 0.2vw + 7px, 11px)',
                            maxWidth: 'clamp(60px, 7vw, 95px)',
                          }}
                          title={guest.role || ''}
                        >
                          {guest.role || '—'}
                        </div>
                      </td>

                      {/* Email (Inline editable on Outreach view, read-only on Editor table for Owner/Admin) */}
                      <td className="py-1.5 px-1 sm:px-2 hidden lg:table-cell">
                        <div className="flex items-center gap-1" style={{ maxWidth: 'clamp(100px, 12vw, 160px)' }}>
                          <div className="relative flex-1 flex items-center min-w-0">
                            {isReadOnlyEditorTable ? (
                              <div
                                className="w-full text-xs px-0.5 py-0.5 truncate select-text"
                                style={{
                                  color: guest.email ? 'var(--text-primary)' : 'var(--text-muted)',
                                  fontSize: 'clamp(9px, 0.25vw + 6.5px, 11px)',
                                }}
                                title={guest.email || '—'}
                              >
                                {guest.email || '—'}
                              </div>
                            ) : (
                              <input
                                type="text"
                                defaultValue={guest.email || ''}
                                key={guest.email || 'empty'}
                                autoComplete="new-password"
                                autoCorrect="off"
                                autoCapitalize="off"
                                spellCheck="false"
                                data-1p-ignore="true"
                                data-lpignore="true"
                                data-form-type="other"
                                aria-autocomplete="none"
                                name={`field_email_${guest.id}`}
                                onBlur={(e) => {
                                  if (e.target.value !== (guest.email || '')) {
                                    handleUpdateField(guest.id, 'email', e.target.value);
                                  }
                                }}
                                placeholder="Add email..."
                                title={guest.email || 'Add email...'}
                                className="w-full bg-transparent border-b border-transparent hover:border-[var(--border-subtle)] focus:border-[var(--color-primary)] focus:outline-none px-0.5 py-0.5 truncate"
                                style={{
                                  color: guest.email ? 'var(--text-primary)' : 'var(--text-muted)',
                                  fontSize: 'clamp(9px, 0.25vw + 6.5px, 11px)',
                                }}
                              />
                            )}
                          </div>

                          {/* Email count badge — shown only when 2+ emails */}
                          {(() => {
                            const emailCount = guest.email
                              ? guest.email.split(',').map((e) => e.trim()).filter(Boolean).length
                              : 0;
                            return emailCount > 1 ? (
                              <span
                                className="flex-none text-[9px] font-bold px-1 py-0.5 rounded-full leading-none cursor-pointer"
                                style={{
                                  backgroundColor: 'rgba(239, 68, 68, 0.12)',
                                  color: '#ef4444',
                                }}
                                title={`${emailCount} emails`}
                                onClick={(e) => { e.stopPropagation(); setEditingEmailsLead(guest); }}
                              >
                                {emailCount}
                              </span>
                            ) : null;
                          })()}

                          {/* Copy button */}
                          {guest.email && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                navigator.clipboard.writeText(guest.email || '');
                                setCopiedEmailId(guest.id);
                                setTimeout(() => setCopiedEmailId(null), 1500);
                              }}
                              className="p-0.5 sm:p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer flex-none"
                              title={copiedEmailId === guest.id ? 'Copied!' : 'Copy email'}
                            >
                              <FontAwesomeIcon
                                icon={copiedEmailId === guest.id ? faCheck : faCopy}
                                className={`w-2.5 h-2.5 ${copiedEmailId === guest.id ? 'text-[var(--color-primary)]' : ''}`}
                              />
                            </button>
                          )}

                          {/* Plus button to open modal for managing/adding more emails (Outreach view or Editor view) */}
                          {!isReadOnlyEditorTable && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingEmailsLead(guest);
                              }}
                              className="p-0.5 sm:p-1 rounded text-[var(--text-muted)] hover:text-[var(--color-primary)] hover:bg-[var(--color-primary-subtle)] transition-colors cursor-pointer flex-none"
                              title="Manage multiple emails"
                            >
                              <FontAwesomeIcon icon={faPlus} className="w-2 h-2" />
                            </button>
                          )}
                        </div>
                      </td>

                      {/* Socials & Links (Strict 3-column aligned grid with gaps) */}
                      <td className="py-1.5 px-1 sm:px-2">
                        <div className="flex items-center gap-1 w-auto">
                          {(() => {
                            const getSafeUrl = (raw?: string | null) => {
                              const clean = sanitizeUrlValue(raw);
                              if (!clean) return '';
                              return clean.startsWith('http://') || clean.startsWith('https://') ? clean : `https://${clean}`;
                            };

                            const ytUrl = getSafeUrl(guest.youtube);
                            const liUrl = getSafeUrl(guest.linkedin);
                            const webUrl = getSafeUrl(guest.website);

                            return (
                              <>
                                {/* Slot 1: YouTube */}
                                <div className="w-4 h-4 sm:w-5 sm:h-5 flex items-center justify-center flex-none">
                                  {ytUrl ? (
                                    <a
                                      href={ytUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                      title="YouTube Channel"
                                      className="w-4 h-4 sm:w-5 sm:h-5 flex items-center justify-center rounded hover:bg-[var(--bg-surface-hover)] transition-colors"
                                      style={{ color: '#FF0000' }}
                                    >
                                      <FontAwesomeIcon icon={faYoutube} className="w-2.5 sm:w-3.5 h-2.5 sm:h-3.5" />
                                    </a>
                                  ) : null}
                                </div>

                                {/* Slot 2: LinkedIn */}
                                <div className="w-4 h-4 sm:w-5 sm:h-5 flex items-center justify-center flex-none">
                                  {liUrl ? (
                                    <a
                                      href={liUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                      title="LinkedIn Profile"
                                      className="w-4 h-4 sm:w-5 sm:h-5 flex items-center justify-center rounded hover:bg-[var(--bg-surface-hover)] transition-colors"
                                      style={{ color: '#0A66C2' }}
                                    >
                                      <FontAwesomeIcon icon={faLinkedin} className="w-2.5 sm:w-3.5 h-2.5 sm:h-3.5" />
                                    </a>
                                  ) : null}
                                </div>

                                {/* Slot 3: Website */}
                                <div className="w-4 h-4 sm:w-5 sm:h-5 flex items-center justify-center flex-none">
                                  {webUrl ? (
                                    <a
                                      href={webUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                      title="Website"
                                      className="w-4 h-4 sm:w-5 sm:h-5 flex items-center justify-center rounded hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] transition-colors text-[var(--text-muted)]"
                                    >
                                      <FontAwesomeIcon icon={faGlobe} className="w-2.5 sm:w-3.5 h-2.5 sm:h-3.5" />
                                    </a>
                                  ) : null}
                                </div>
                              </>
                            );
                          })()}
                        </div>
                      </td>

                      {/* ICP Tier */}
                      {!isEditorView && (
                        <td className="py-1.5 px-1 sm:px-2 hidden xl:table-cell">
                          <CustomDropdown
                            value={guest.icp_tier || 'unmapped'}
                            options={ICP_TIERS}
                            onChange={(val) => handleUpdateField(guest.id, 'icp_tier', val)}
                          />
                        </td>
                      )}

                      {/* Outreach Strategy */}
                      {!isEditorView && (
                        <td className="py-1.5 px-1 sm:px-2 hidden lg:table-cell">
                          <CustomDropdown
                            value={guest.outreach_channel || 'unmapped'}
                            options={OUTREACH_CHANNELS}
                            onChange={(val) => handleUpdateField(guest.id, 'outreach_channel', val)}
                          />
                        </td>
                      )}

                      {/* Assigned Editor Column (for editor pipeline/editor view) */}
                      {isEditorView && (
                        <td className="py-1.5 px-1 sm:px-2">
                          <div
                            className="px-2 py-1 rounded-[var(--radius-sm)] border text-[11px] font-semibold truncate"
                            style={{
                              backgroundColor: guest.assigned_name ? 'var(--color-primary-subtle)' : 'var(--bg-app)',
                              borderColor: 'var(--border-subtle)',
                              color: guest.assigned_name ? 'var(--color-primary)' : 'var(--text-muted)',
                              maxWidth: 'clamp(90px, 8vw, 120px)',
                            }}
                            title={guest.assigned_name || 'Unassigned'}
                          >
                            {guest.assigned_name || 'Unassigned'}
                          </div>
                        </td>
                      )}

                      {/* Edit Status (Mail Status / Edit Status) */}
                      <td className="py-1.5 px-1 sm:px-2">
                        {isReadOnlyEditorTable ? (
                          <div
                            className="px-2 py-1 rounded-[var(--radius-sm)] border text-[11px] font-semibold truncate"
                            style={{
                              backgroundColor: currentStatus.bg || 'var(--bg-surface-hover)',
                              borderColor: 'var(--border-subtle)',
                              color: currentStatus.color || 'var(--text-primary)',
                              maxWidth: 'clamp(90px, 8vw, 120px)',
                            }}
                            title={currentStatus.label}
                          >
                            {currentStatus.label}
                          </div>
                        ) : (
                          <CustomDropdown
                            value={guest.status || 'new'}
                            options={activeStatuses}
                            isStatus={true}
                            onChange={(val) => handleUpdateField(guest.id, 'status', val)}
                          />
                        )}
                      </td>

                      {/* LinkedIn Status (Outreach Pipeline only) */}
                      {!isEditorView && (
                        <td className="py-1.5 px-1 sm:px-2 hidden md:table-cell">
                          <CustomDropdown
                            value={guest.linkedin_status || 'new'}
                            options={LEAD_STATUSES}
                            isStatus={true}
                            onChange={(val) => handleUpdateField(guest.id, 'linkedin_status', val)}
                          />
                        </td>
                      )}

                      {/* Follow-ups */}
                      {!isEditorView && (
                        <td className="py-1.5 px-1 sm:px-2">
                          <TouchesTracker
                            touches={guest.touches || []}
                            linkedinTouches={guest.linkedin_touches || []}
                            onChange={(newTouches) => handleUpdateField(guest.id, 'touches', newTouches)}
                            onLinkedinChange={(newLiTouches) => handleUpdateField(guest.id, 'linkedin_touches', newLiTouches)}
                          />
                        </td>
                      )}

                      {/* Links / Deliverable URL (Drive link for edited files on Editor table) */}
                      {isEditorView && (
                        <td className="py-1.5 px-1 sm:px-2">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setEditingLinksLead(guest)}
                              className="flex items-center gap-1 px-1.5 py-0.5 sm:py-1 rounded-[var(--radius-md)] font-semibold cursor-pointer transition-colors border hover:bg-[var(--bg-surface-hover)] whitespace-nowrap"
                              style={{
                                borderColor: 'var(--border-subtle)',
                                backgroundColor: guest.episode_link?.trim() ? 'var(--color-primary-subtle)' : 'var(--bg-app)',
                                color: guest.episode_link?.trim() ? 'var(--color-primary)' : 'var(--text-secondary)',
                                fontSize: 'clamp(9px, 0.25vw + 6.5px, 11px)',
                              }}
                              title={guest.episode_link?.trim() ? guest.episode_link : isReadOnlyEditorTable ? 'No link provided' : 'Click to add Drive/Delivery link'}
                            >
                              <FontAwesomeIcon icon={faLink} style={{ width: '10px', height: '10px' }} />
                              <span>
                                {guest.episode_link?.trim()
                                  ? 'Drive Link'
                                  : isReadOnlyEditorTable
                                    ? 'No Link'
                                    : 'Add Link'}
                              </span>
                            </button>
                            {guest.episode_link?.trim() && (
                              <a
                                href={guest.episode_link.trim().startsWith('http') ? guest.episode_link.trim() : 'https://' + guest.episode_link.trim()}
                                target="_blank"
                                rel="noreferrer"
                                className="p-1 rounded text-[var(--color-primary)] hover:bg-[var(--color-primary-subtle)] transition-colors flex-none"
                                title="Open Drive/Deliverable Link in new tab"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="w-2.5 h-2.5" />
                              </a>
                            )}
                          </div>
                        </td>
                      )}

                      {/* Notes (View notes button that opens modal) */}
                      <td className="py-1.5 px-1 sm:px-2 hidden sm:table-cell">
                        <button
                          type="button"
                          onClick={() => setEditingNotesLead(guest)}
                          className="flex items-center gap-1 px-1.5 py-0.5 sm:py-1 rounded-[var(--radius-md)] font-semibold cursor-pointer transition-colors border hover:bg-[var(--bg-surface-hover)] whitespace-nowrap"
                          style={{
                            borderColor: 'var(--border-subtle)',
                            backgroundColor: guest.notes?.trim() ? 'var(--color-primary-subtle)' : 'var(--bg-app)',
                            color: guest.notes?.trim() ? 'var(--color-primary)' : 'var(--text-secondary)',
                            fontSize: 'clamp(9px, 0.25vw + 6.5px, 11px)',
                          }}
                          title={guest.notes?.trim() ? guest.notes : isReadOnlyEditorTable ? 'No notes' : 'Click to add notes'}
                        >
                          <FontAwesomeIcon icon={faNoteSticky} style={{ width: '10px', height: '10px' }} />
                          <span>{guest.notes?.trim() ? 'View' : isReadOnlyEditorTable ? 'None' : 'Add'}</span>
                        </button>
                      </td>

                      {/* Actions */}
                      {!isEditorView && (
                        <td className="py-1.5 px-1 sm:px-2 text-right">
                          {canManageLeads ? (
                            <button
                              type="button"
                              onClick={() => handleDelete(guest.id)}
                              className="p-1 sm:p-1.5 rounded-[var(--radius-sm)] transition-colors cursor-pointer text-[var(--text-muted)] hover:text-red-500 hover:bg-[rgba(239,68,68,0.08)] flex items-center justify-center ml-auto"
                              title="Delete Lead"
                            >
                              <FontAwesomeIcon icon={faTrashCan} className="w-3 h-3" />
                            </button>
                          ) : (
                            <span className="text-[10px] text-[var(--text-muted)] italic pr-1">Sample</span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Summary */}
        <div
          className="flex items-center justify-between p-3 border-t text-[11px]"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-muted)',
          }}
        >
          <span>
            {(() => {
              const currentTableCount = paginatedGuests.length;
              const totalSetCount = metrics.total;
              return `Showing ${currentTableCount}/${totalSetCount} leads`;
            })()}
          </span>
          {selectedIds.length > 0 && (
            <span style={{ color: 'var(--color-primary)', fontWeight: 'bold' }}>
              {selectedIds.length} lead(s) selected
            </span>
          )}
        </div>
      </div>

      {/* Add Lead Modal */}
      <AddLeadModal
        isOpen={isAddModalOpen}
        sets={sets}
        activeSetId={selectedSetId}
        onClose={() => setIsAddModalOpen(false)}
        onSubmit={handleAddLead}
      />

      {/* Manage Multiple Emails Modal */}
      {editingEmailsLead && (
        <ManageEmailsModal
          isOpen={!!editingEmailsLead}
          leadName={editingEmailsLead.name}
          currentEmail={editingEmailsLead.email || ''}
          onClose={() => setEditingEmailsLead(null)}
          onSave={async (emailString) => {
            if (editingEmailsLead) {
              await handleUpdateField(editingEmailsLead.id, 'email', emailString);
            }
          }}
        />
      )}

      {/* Create Set (Group) Modal */}
      <CreateSetModal
        isOpen={isCreateSetModalOpen}
        nextSetNumber={nextSetNumber}
        onClose={() => setIsCreateSetModalOpen(false)}
        onSubmit={handleCreateSet}
      />

      {/* View & Edit Set Details Modal */}
      {selectedSetId !== 'all' && selectedSetId !== 'unassigned' && (
        <SetDetailsModal
          isOpen={isSetDetailsModalOpen}
          set={sets.find((s) => s.id === selectedSetId) || null}
          leadCount={guests.filter((g) => g.set_id === selectedSetId).length}
          onClose={() => setIsSetDetailsModalOpen(false)}
          onUpdate={handleUpdateSet}
          onDelete={handleDeleteSet}
        />
      )}

      {/* View & Edit Lead Drive / Delivery Links Modal */}
      {editingLinksLead && (
        <LeadLinksModal
          isOpen={!!editingLinksLead}
          leadName={editingLinksLead.name}
          leadCompany={editingLinksLead.company}
          initialLink={editingLinksLead.episode_link || ''}
          readOnly={isReadOnlyEditorTable}
          onClose={() => setEditingLinksLead(null)}
          onSave={async (newLink) => {
            if (editingLinksLead) {
              await handleUpdateField(editingLinksLead.id, 'episode_link', newLink);
            }
          }}
        />
      )}

      {/* View & Edit Lead Notes Modal */}
      {editingNotesLead && (
        <LeadNotesModal
          isOpen={!!editingNotesLead}
          leadName={editingNotesLead.name}
          leadCompany={editingNotesLead.company}
          initialNotes={editingNotesLead.notes || ''}
          readOnly={isReadOnlyEditorTable}
          onClose={() => setEditingNotesLead(null)}
          onSave={async (newNotes) => {
            if (editingNotesLead) {
              await handleUpdateField(editingNotesLead.id, 'notes', newNotes);
            }
          }}
        />
      )}

      {/* Global In-App Confirmation & Alert Modal */}
      <ConfirmModal
        isOpen={confirmModalConfig.isOpen}
        onClose={() => setConfirmModalConfig((prev) => ({ ...prev, isOpen: false }))}
        title={confirmModalConfig.title}
        message={confirmModalConfig.message}
        type={confirmModalConfig.type}
        confirmText={confirmModalConfig.confirmText}
        cancelText={confirmModalConfig.cancelText}
        onConfirm={confirmModalConfig.onConfirm}
        actions={confirmModalConfig.actions}
      />

      {/* Floating Lower-Right Toast Notification (Design System Aligned & Animated) */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-3 px-4 py-3 rounded-[var(--radius-lg)] border shadow-[var(--shadow-xl)] max-w-sm backdrop-blur-md transition-all ${toast.isExiting ? 'animate-toast-out' : 'animate-toast-in'
            }`}
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor:
              toast.type === 'danger'
                ? '#ef4444'
                : toast.type === 'info'
                  ? 'var(--color-primary)'
                  : '#10b981',
          }}
        >
          <div
            className="w-7 h-7 rounded-[var(--radius-md)] flex items-center justify-center flex-shrink-0"
            style={{
              backgroundColor:
                toast.type === 'danger'
                  ? 'rgba(239, 68, 68, 0.12)'
                  : toast.type === 'info'
                    ? 'var(--color-primary-subtle)'
                    : 'rgba(16, 185, 129, 0.12)',
              color:
                toast.type === 'danger'
                  ? '#ef4444'
                  : toast.type === 'info'
                    ? 'var(--color-primary)'
                    : '#10b981',
            }}
          >
            <FontAwesomeIcon
              icon={
                toast.type === 'danger'
                  ? faCircleXmark
                  : toast.type === 'info'
                    ? faInfoCircle
                    : faCircleCheck
              }
              className="w-3.5 h-3.5"
            />
          </div>
          <p
            className="text-xs font-semibold leading-snug flex-1"
            style={{ color: 'var(--text-primary)' }}
          >
            {toast.message}
          </p>
          <button
            type="button"
            onClick={dismissToast}
            className="p-1 rounded-[var(--radius-sm)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer"
            title="Dismiss"
          >
            <FontAwesomeIcon icon={faXmark} className="w-3 h-3" />
          </button>
        </div>
      )}
    </div>
  );
}
