'use client';

import React, { useState, useEffect, useTransition, useMemo, useRef } from 'react';
import { Guest } from '@/types/crm';
import {
  ICP_TIERS,
  OUTREACH_CHANNELS,
  LEAD_STATUSES,
  EDITOR_LEAD_STATUSES,
  PIPELINE_TABS,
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
  faCircleCheck,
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
  const isActualEditor = currentUserRole === 'editor' || currentUserRole === 'client';
  const isEditorView = isActualEditor || isEditorPipeline;
  // If owner/admin is viewing editor pipeline, links and notes are view-only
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
  const [isAddLeadDropdownOpen, setIsAddLeadDropdownOpen] = useState(false);
  const addLeadDropdownRef = useRef<HTMLDivElement>(null);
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

  // Update selectedSetId helper with localStorage persistence
  const handleSelectSet = (newSetId: string) => {
    setSelectedSetId(newSetId);
    try {
      localStorage.setItem(storageKey, newSetId);
    } catch {
      // Ignore
    }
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

  // Handle Create Lead Set (with optional CSV bulk import)
  const handleCreateSet = async (setName: string, creatorName?: string, csvFile?: File) => {
    startTransition(async () => {
      const res = await createLeadSetAction(setName, creatorName);
      if (res.success && res.data) {
        const newSet = res.data as LeadSet;
        setSets((prev) => [newSet, ...prev]);
        handleSelectSet(newSet.id);
        // If a CSV file was attached, import leads into the newly created set
        if (csvFile) {
          importLeadsFromCSV(csvFile, { setId: newSet.id, setName: newSet.set_name, setNumber: newSet.set_number });
        }
      } else {
        showAlert('Set Creation Failed', res.error || 'Failed to create lead set. Please try again.');
      }
    });
  };

  // Close Add Lead dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (addLeadDropdownRef.current && !addLeadDropdownRef.current.contains(e.target as Node)) {
        setIsAddLeadDropdownOpen(false);
      }
    };
    if (isAddLeadDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isAddLeadDropdownOpen]);

  // Handle bulk CSV import from the Add Lead dropdown
  const handleBulkImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      importLeadsFromCSV(file);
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
      } else {
        showAlert('Set Update Failed', res.error || 'Failed to update lead set.');
      }
    });
  };

  // Execute Set Deletion
  const executeDeleteSet = (setId: string, deleteLeadsAlso: boolean) => {
    startTransition(async () => {
      const res = await deleteLeadSetAction(setId, deleteLeadsAlso);
      if (res.success) {
        setSets((prev) => prev.filter((s) => s.id !== setId));
        if (deleteLeadsAlso) {
          setGuests((prev) => prev.filter((g) => g.set_id !== setId));
        } else {
          setGuests((prev) =>
            prev.map((g) => (g.set_id === setId ? { ...g, set_id: null, set_name: '', set_number: null } : g))
          );
        }
        handleSelectSet('all');
      } else {
        showAlert('Delete Set Failed', res.error || 'Failed to delete lead set.');
      }
    });
  };

  // Handle Delete Lead Set with Custom Modal Dialog
  const handleDeleteSet = async (setId: string) => {
    const targetSet = sets.find((s) => s.id === setId);
    if (!targetSet) return;

    setConfirmModalConfig({
      isOpen: true,
      title: `Delete Set "${targetSet.set_name}"`,
      message: `How would you like to handle leads in this set? You can either delete the set and all of its leads, or delete only the set while keeping the leads unassigned.`,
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
      }
    });
  };

  // Handle Inline & Multi-Select Update
  const handleUpdateField = async (
    guestId: string,
    field: keyof Guest,
    value: unknown,
    allowMultiBatch: boolean = true
  ) => {
    // If allowMultiBatch is true and the changed lead is part of multi-selection, update all selected leads simultaneously
    const targetIds = allowMultiBatch && selectedIds.includes(guestId) ? selectedIds : [guestId];

    // Optimistic update
    setGuests((prev) =>
      prev.map((g) => (targetIds.includes(g.id) ? { ...g, [field]: value } : g))
    );

    // Touch set modified time for affected sets
    const affectedGuests = guests.filter((g) => targetIds.includes(g.id));
    const affectedSetIds = Array.from(new Set(affectedGuests.map((g) => g.set_id).filter(Boolean)));
    if (affectedSetIds.length > 0) {
      const nowIso = new Date().toISOString();
      setSets((prev) =>
        prev.map((s) => (affectedSetIds.includes(s.id) ? { ...s, updated_at: nowIso } : s))
      );
    }

    startTransition(async () => {
      if (targetIds.length > 1) {
        await bulkUpdateGuestsAction(targetIds, { [field]: value });
      } else {
        await updateGuestAction(guestId, { [field]: value });
      }
    });
  };

  // Execute Single Lead Deletion
  const executeDeleteLead = (guestId: string) => {
    const targetGuest = guests.find((g) => g.id === guestId);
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
    });
  };

  // Handle Delete Lead with Confirmation Modal
  const handleDelete = (guestId: string) => {
    const target = guests.find((g) => g.id === guestId);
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
    const targetsToDelete = guests.filter((g) => idsToDelete.includes(g.id));
    setGuests((prev) => prev.filter((g) => !idsToDelete.includes(g.id)));
    setSelectedIds([]);

    const affectedSetIds = Array.from(new Set(targetsToDelete.map((g) => g.set_id).filter(Boolean)));
    if (affectedSetIds.length > 0) {
      const nowIso = new Date().toISOString();
      setSets((prev) =>
        prev.map((s) => (affectedSetIds.includes(s.id) ? { ...s, updated_at: nowIso } : s))
      );
    }

    startTransition(async () => {
      const res = await bulkDeleteGuestsAction(idsToDelete);
      if (!res.success) {
        showAlert('Bulk Delete Error', res.error || 'Failed to delete selected leads.');
      }
    });
  };

  // Handle Bulk Delete with Confirmation Modal
  const handleBulkDelete = () => {
    if (selectedIds.length === 0) return;

    setConfirmModalConfig({
      isOpen: true,
      title: 'Bulk Delete Leads',
      message: `Are you sure you want to permanently delete ${selectedIds.length} selected lead(s)? This action cannot be undone.`,
      type: 'danger',
      confirmText: `Delete ${selectedIds.length} Leads`,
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

  // Export to CSV
  const handleExportCSV = () => {
    const headers = [
      'Name',
      'Company',
      'Website',
      'YouTube',
      'LinkedIn',
      'Email',
      'Confidence',
      'ICP Tier',
      'Outreach Channel',
      'Status',
      'Notes',
    ];
    const rows = filteredGuests.map((g) => [
      `"${g.name || ''}"`,
      `"${g.company || ''}"`,
      `"${g.website || ''}"`,
      `"${g.youtube || ''}"`,
      `"${g.linkedin || ''}"`,
      `"${g.email || ''}"`,
      `"${g.confidence || ''}"`,
      `"${g.icp_tier || ''}"`,
      `"${g.outreach_channel || ''}"`,
      `"${g.status || ''}"`,
      `"${(g.notes || '').replace(/"/g, '""')}"`,
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `greenroom_leads_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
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

  // CSV Parser & Importer helper
  const importLeadsFromCSV = (
    file: File,
    overrideSetInfo?: { setId: string; setName: string; setNumber?: number | null }
  ) => {
    const reader = new FileReader();
    reader.onload = async (event) => {
      const text = event.target?.result as string;
      if (!text) return;

      const parsedRows = parseCsvText(text.trim());
      if (parsedRows.length === 0) return;

      // Check for header row
      const firstRow = parsedRows[0].map((s) => s.trim().toLowerCase());
      const hasHeader =
        firstRow[0] === 'name' ||
        firstRow[0] === 'guest' ||
        firstRow.includes('company') ||
        firstRow.includes('email');

      const dataRows = hasHeader ? parsedRows.slice(1) : parsedRows;
      const parsedLeads: Partial<Guest>[] = [];

      dataRows.forEach((r) => {
        const name = (r[0] || '').trim();
        if (!name) return;

        parsedLeads.push({
          name: name,
          company: (r[1] || '').trim(),
          linkedin: (r[2] || '').trim(),
          website: (r[3] || '').trim(),
          youtube: (r[4] || '').trim(),
          email: (r[5] || '').trim(),
          episode: (r[6] || '').trim(),
          episode_link: (r[7] || '').trim(),
          confidence: ['High', 'Medium', 'Low'].includes((r[8] || '').trim())
            ? (r[8] || '').trim()
            : 'Medium',
          icp_tier: (r[9] || '').trim() || 'unmapped',
          outreach_channel: (r[10] || '').trim() || 'unmapped',
          role: (r[11] || '').trim(),
          status: 'new',
          notes: (r[12] || r[15] || '').trim(),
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

        startTransition(async () => {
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
          } else {
            showAlert('CSV Import Error', res.error || 'Failed to import leads. Please verify your CSV format.');
          }
        });
      }
    };
    reader.readAsText(file);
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
    const sent = scopedGuests.filter(
      (g) => g.status === 'sent' || g.status === 'contacted' || (g.touches && g.touches.length > 0)
    ).length;
    const inTalk = scopedGuests.filter((g) => g.status === 'in-talk' || g.status === 'replied').length;
    const meetings = scopedGuests.filter((g) => g.status === 'meeting').length;
    const converted = scopedGuests.filter((g) => g.status === 'converted' || g.status === 'closed').length;
    const unmapped = scopedGuests.filter(
      (g) => !g.icp_tier || g.icp_tier === 'unmapped' || !g.outreach_channel || g.outreach_channel === 'unmapped'
    ).length;

    // Follow up pending: leads in active pipeline (sent / in-talk / new) that have fewer than 5 touches and not converted/rejected
    const followUpPending = scopedGuests.filter((g) => {
      const touchesCount = g.touches ? g.touches.length : 0;
      const isTerminal = g.status === 'converted' || g.status === 'closed' || g.status === 'rejected' || g.status === 'passed';
      return !isTerminal && touchesCount > 0 && touchesCount < 5;
    }).length;

    const contactRate = total > 0 ? Math.round((sent / total) * 100) : 0;
    const conversionRate = total > 0 ? Math.round(((meetings + converted) / total) * 100) : 0;

    return {
      total,
      sent,
      inTalk,
      meetings,
      converted,
      unmapped,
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

  const pipelineCards = [
    {
      title: 'Sheet Owner',
      value: activeSetOwner,
      subtitle: activeSetName,
      icon: faUserTie,
      color: 'var(--color-primary)',
      bg: 'var(--color-primary-subtle)',
    },
    {
      title: activeSetName,
      value: metrics.total,
      subtitle: `${metrics.newCount} new leads in sheet`,
      icon: faUsers,
      color: 'var(--color-primary)',
      bg: 'var(--color-primary-subtle)',
    },
    {
      title: 'Outreach Active',
      value: metrics.sent,
      subtitle: `${metrics.contactRate}% outreach rate`,
      icon: faPaperPlane,
      color: 'var(--color-primary)',
      bg: 'var(--color-primary-subtle)',
    },
    {
      title: 'Follow-ups Due',
      value: metrics.followUpPending,
      subtitle: metrics.followUpPending > 0 ? 'Touches 1-4 active' : 'No overdue touches',
      icon: faClock,
      color: 'var(--text-secondary)',
      bg: 'var(--bg-app)',
    },
    {
      title: 'Meetings & Converted',
      value: metrics.meetings + metrics.converted,
      subtitle: `${metrics.meetings} meetings · ${metrics.converted} converted`,
      icon: faCalendarCheck,
      color: 'var(--color-primary)',
      bg: 'var(--color-primary-subtle)',
    },
    {
      title: 'Unmapped Leads',
      value: metrics.unmapped,
      subtitle: metrics.unmapped > 0 ? 'Needs tier / strategy' : 'All leads categorized',
      icon: faLayerGroup,
      color: metrics.unmapped > 0 ? 'var(--text-secondary)' : 'var(--text-muted)',
      bg: metrics.unmapped > 0 ? 'var(--bg-app)' : 'var(--bg-surface-hover)',
    },
  ];

  return (
    <div className="space-y-4 w-full min-w-0">
      {/* 0. Top Pipeline Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {pipelineCards.map((card, idx) => (
          <div
            key={idx}
            className="border p-3.5 flex flex-col justify-between transition-all hover:shadow-xs"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              borderRadius: 'var(--radius-lg)',
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            <div className="flex items-center justify-between">
              <span
                style={{
                  fontSize: 'var(--text-xs)',
                  fontWeight: 'var(--font-semibold)',
                  color: 'var(--text-secondary)',
                }}
              >
                {card.title}
              </span>
              <div
                className="w-7 h-7 rounded-[var(--radius-md)] flex items-center justify-center"
                style={{
                  backgroundColor: card.bg,
                  color: card.color,
                }}
              >
                <FontAwesomeIcon icon={card.icon} className="w-3 h-3" />
              </div>
            </div>

            <div className="mt-2">
              <div
                style={{
                  fontSize: 'var(--text-2xl)',
                  fontWeight: 'var(--font-extrabold)',
                  color: 'var(--text-primary)',
                  letterSpacing: '-0.02em',
                  lineHeight: '1.1',
                }}
              >
                {card.value}
              </div>
              <p
                className="mt-1 truncate"
                style={{
                  fontSize: '11px',
                  fontWeight: 'var(--font-medium)',
                  color: 'var(--text-muted)',
                }}
              >
                {card.subtitle}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* 1. Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2">
        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
          {/* Bulk Batch Actions (Visible when leads are selected) */}
          {selectedIds.length > 0 && (
            <div className="flex items-center gap-2 p-1 px-2 border rounded-[var(--radius-md)] bg-[var(--color-primary-subtle)] animate-in fade-in" style={{ borderColor: 'var(--color-primary)' }}>
              <span className="text-[11px] font-bold" style={{ color: 'var(--color-primary)' }}>
                Batch ({selectedIds.length}):
              </span>

              {/* Batch Mail Status */}
              <CustomDropdown
                value=""
                placeholder="Mail Status..."
                options={activeStatuses}
                isStatus={true}
                onChange={(val) => {
                  if (val) {
                    handleUpdateField(selectedIds[0], 'status', val);
                  }
                }}
                width="115px"
              />

              {/* Batch LinkedIn Status */}
              {!isEditorView && (
                <CustomDropdown
                  value=""
                  placeholder="LinkedIn Status..."
                  options={LEAD_STATUSES}
                  isStatus={true}
                  onChange={(val) => {
                    if (val) {
                      handleUpdateField(selectedIds[0], 'linkedin_status', val);
                    }
                  }}
                  width="130px"
                />
              )}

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
                  <span>Delete</span>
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

          {/* CSV Export */}
          <button
            type="button"
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 px-3 py-1.5 border rounded-[var(--radius-md)] text-xs font-semibold cursor-pointer transition-colors"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
            title="Export CSV"
          >
            <FontAwesomeIcon icon={faArrowUp} className="w-3 h-3" />
            <span>Export</span>
          </button>

          {/* Add Lead — Split Dropdown */}
          {canManageLeads && (
            <div ref={addLeadDropdownRef} className="relative">
              {/* Hidden bulk file input */}
              <input
                ref={bulkImportInputRef}
                type="file"
                accept=".csv"
                onChange={handleBulkImportFile}
                className="hidden"
              />

              {/* Main button — opens dropdown */}
              <button
                type="button"
                onClick={() => setIsAddLeadDropdownOpen((prev) => !prev)}
                className="flex items-center gap-1.5 pl-3.5 pr-3 py-1.5 rounded-[var(--radius-md)] text-xs font-bold text-white cursor-pointer transition-all hover:brightness-110 shadow-sm"
                style={{ backgroundColor: 'var(--color-primary)' }}
              >
                <FontAwesomeIcon icon={faPlus} className="w-3.5 h-3.5" />
                <span>Add Lead</span>
                <FontAwesomeIcon
                  icon={faArrowDown}
                  className={`w-2 h-2 ml-0.5 opacity-80 transition-transform duration-150 ${isAddLeadDropdownOpen ? 'rotate-180' : ''}`}
                />
              </button>

              {/* Dropdown menu */}
              {isAddLeadDropdownOpen && (
                <div
                  className="absolute right-0 top-full mt-1.5 w-48 rounded-[var(--radius-lg)] border shadow-2xl p-1.5 z-50 animate-in fade-in zoom-in-95 duration-100"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    boxShadow: '0 12px 28px -5px rgba(0,0,0,0.2)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => { setIsAddModalOpen(true); setIsAddLeadDropdownOpen(false); }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-[var(--radius-md)] cursor-pointer transition-all hover:bg-[var(--color-primary-subtle)] hover:text-[var(--color-primary)] text-left"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    <FontAwesomeIcon icon={faPlus} className="w-3 h-3 opacity-70" />
                    <div>
                      <div className="font-semibold">Add Single</div>
                      <div className="text-[10px] opacity-60">Open the add lead form</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => { bulkImportInputRef.current?.click(); setIsAddLeadDropdownOpen(false); }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-[var(--radius-md)] cursor-pointer transition-all hover:bg-[var(--color-primary-subtle)] hover:text-[var(--color-primary)] text-left"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    <FontAwesomeIcon icon={faArrowDown} className="w-3 h-3 opacity-70" />
                    <div>
                      <div className="font-semibold">Add Bulk</div>
                      <div className="text-[10px] opacity-60">Import leads from CSV file</div>
                    </div>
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
                onClick={() => setActiveTab(tab.value)}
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
                <th className="py-2 px-1 sm:px-2 font-bold">Name</th>
                <th className="py-2 px-1 sm:px-2 font-bold hidden sm:table-cell">Company</th>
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
                <th className="py-2 px-1 sm:px-2 font-bold">Mail Status</th>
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

                      {/* Email (Inline editable with copy and manage modal) */}
                      <td className="py-1.5 px-1 sm:px-2 hidden lg:table-cell">
                        <div className="flex items-center gap-1" style={{ maxWidth: 'clamp(100px, 12vw, 160px)' }}>
                          <div className="relative flex-1 flex items-center min-w-0">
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
                                  handleUpdateField(guest.id, 'email', e.target.value, false);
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

                          {/* Plus button to open modal for managing/adding more emails */}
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
                        </div>
                      </td>

                      {/* Socials & Links (Strict 3-column aligned grid with gaps) */}
                      <td className="py-1.5 px-1 sm:px-2">
                        <div className="flex items-center gap-1 w-auto">
                          {/* Slot 1: YouTube */}
                          <div className="w-4 h-4 sm:w-5 sm:h-5 flex items-center justify-center flex-none">
                            {guest.youtube ? (
                              <a
                                href={guest.youtube.startsWith('http') ? guest.youtube : `https://${guest.youtube}`}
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
                            {guest.linkedin ? (
                              <a
                                href={guest.linkedin.startsWith('http') ? guest.linkedin : `https://${guest.linkedin}`}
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
                            {guest.website ? (
                              <a
                                href={guest.website.startsWith('http') ? guest.website : `https://${guest.website}`}
                                target="_blank"
                                rel="noreferrer"
                                title="Website"
                                className="w-4 h-4 sm:w-5 sm:h-5 flex items-center justify-center rounded hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] transition-colors text-[var(--text-muted)]"
                              >
                                <FontAwesomeIcon icon={faGlobe} className="w-2.5 sm:w-3.5 h-2.5 sm:h-3.5" />
                              </a>
                            ) : null}
                          </div>
                        </div>
                      </td>

                      {/* ICP Tier */}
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
                          {isReadOnlyEditorTable ? (
                            /* Admin can assign or change editor assignment */
                            <CustomDropdown
                              value={guest.assigned_to || ''}
                              placeholder="Unassigned"
                              options={[
                                { value: '', label: 'Unassigned' },
                                ...editorsList.map((e) => ({
                                  value: e.id,
                                  label: e.name,
                                })),
                              ]}
                              onChange={(val) => {
                                const matchedEditor = editorsList.find((e) => e.id === val);
                                handleUpdateField(guest.id, 'assigned_to', val || null);
                                if (matchedEditor) {
                                  handleUpdateField(guest.id, 'assigned_name', matchedEditor.name);
                                } else {
                                  handleUpdateField(guest.id, 'assigned_name', null);
                                }
                              }}
                              width="clamp(90px, 8vw, 120px)"
                            />
                          ) : (
                            /* Editor view: read-only assigned badge */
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
                          )}
                        </td>
                      )}

                      {/* Mail Status */}
                      <td className="py-1.5 px-1 sm:px-2">
                        <CustomDropdown
                          value={guest.status || 'new'}
                          options={activeStatuses}
                          isStatus={true}
                          onChange={(val) => handleUpdateField(guest.id, 'status', val)}
                        />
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
    </div>
  );
}
