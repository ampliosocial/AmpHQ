'use client';

import React, { useState, useTransition, useMemo } from 'react';
import { Guest } from '@/types/crm';
import {
  ICP_TIERS,
  OUTREACH_CHANNELS,
  LEAD_STATUSES,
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
import TouchesTracker from './TouchesTracker';
import CustomDropdown from './CustomDropdown';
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
} from '@fortawesome/free-solid-svg-icons';
import {
  faYoutube,
  faLinkedin,
} from '@fortawesome/free-brands-svg-icons';
import { LeadSet } from '@/types/crm';

interface LeadPipelineProps {
  initialGuests: Guest[];
  initialSets?: LeadSet[];
}

export default function LeadPipelineView({ initialGuests, initialSets = [] }: LeadPipelineProps) {
  const [guests, setGuests] = useState<Guest[]>(initialGuests);
  const [sets, setSets] = useState<LeadSet[]>(initialSets);
  const [selectedSetId, setSelectedSetId] = useState<string>('all');
  const [activeTab, setActiveTab] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [icpFilter, setIcpFilter] = useState('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isCreateSetModalOpen, setIsCreateSetModalOpen] = useState(false);
  const [isSetDetailsModalOpen, setIsSetDetailsModalOpen] = useState(false);
  const [editingEmailsLead, setEditingEmailsLead] = useState<Guest | null>(null);
  const [editingNotesLead, setEditingNotesLead] = useState<Guest | null>(null);
  const [copiedEmailId, setCopiedEmailId] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [isPending, startTransition] = useTransition();

  const PAGE_SIZE = 30;

  // Filtered leads
  const filteredGuests = useMemo(() => {
    return guests.filter((guest) => {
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
  }, [guests, selectedSetId, activeTab, statusFilter, icpFilter, searchQuery]);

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

  // Handle Create Lead Set
  const handleCreateSet = async (setName: string, creatorName?: string) => {
    startTransition(async () => {
      const res = await createLeadSetAction(setName, creatorName);
      if (res.success && res.data) {
        setSets((prev) => [res.data as LeadSet, ...prev]);
        setSelectedSetId((res.data as LeadSet).id);
      } else {
        alert('Failed to create set: ' + (res.error || 'Unknown error'));
      }
    });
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
        alert('Failed to update set: ' + (res.error || 'Unknown error'));
      }
    });
  };

  // Handle Delete Lead Set
  const handleDeleteSet = async (setId: string) => {
    const targetSet = sets.find((s) => s.id === setId);
    if (!targetSet) return;

    const confirmMsg = `Are you sure you want to delete "${targetSet.set_name}"?\n\nOK = Delete Set & its Leads\nCancel = Keep Leads (Unassign them)`;
    const deleteLeadsAlso = confirm(confirmMsg);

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
        setSelectedSetId('all');
      } else {
        alert('Failed to delete set: ' + (res.error || 'Unknown error'));
      }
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
  const handleUpdateField = async (guestId: string, field: keyof Guest, value: unknown) => {
    // If the changed lead is part of multi-selection, update all selected leads simultaneously
    const targetIds = selectedIds.includes(guestId) ? selectedIds : [guestId];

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

  // Handle Delete
  const handleDelete = async (guestId: string) => {
    if (!confirm('Are you sure you want to remove this lead?')) return;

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

  // Handle Bulk Delete
  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    if (!confirm(`Are you sure you want to permanently delete ${selectedIds.length} selected lead(s)?`)) return;

    const idsToDelete = [...selectedIds];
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
        alert('Failed to delete leads: ' + (res.error || 'Unknown error'));
        window.location.reload();
      }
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

  // CSV Import
  const handleImportCSV = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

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
        const setInfo = activeSet
          ? { setId: activeSet.id, setName: activeSet.set_name, setNumber: activeSet.set_number }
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
            if (activeSet) {
              const nowIso = res.updatedSetTime || new Date().toISOString();
              setSets((prev) =>
                prev.map((s) => (s.id === activeSet.id ? { ...s, updated_at: nowIso } : s))
              );
            }
          } else {
            alert('Import error: ' + (res.error || 'Failed to import leads'));
          }
        });
      }
    };
    reader.readAsText(file);
    // Reset file input value so user can re-upload if needed
    e.target.value = '';
  };

  // Pipeline KPI Metrics Computation (Scoped to Active Set View)
  const metrics = useMemo(() => {
    // Determine scope of leads based on selected set
    const scopedGuests = selectedSetId === 'all'
      ? guests
      : selectedSetId === 'unassigned'
        ? guests.filter((g) => !g.set_id)
        : guests.filter((g) => g.set_id === selectedSetId);

    const total = scopedGuests.length;
    const contacted = scopedGuests.filter(
      (g) => g.status === 'contacted' || (g.touches && g.touches.length > 0)
    ).length;
    const replied = scopedGuests.filter((g) => g.status === 'replied').length;
    const meetings = scopedGuests.filter((g) => g.status === 'meeting').length;
    const closed = scopedGuests.filter((g) => g.status === 'closed').length;
    const unmapped = scopedGuests.filter(
      (g) => !g.icp_tier || g.icp_tier === 'unmapped' || !g.outreach_channel || g.outreach_channel === 'unmapped'
    ).length;

    // Follow up pending: leads in active pipeline (contacted / replied / new) that have fewer than 5 touches and not closed/passed
    const followUpPending = scopedGuests.filter((g) => {
      const touchesCount = g.touches ? g.touches.length : 0;
      const isTerminal = g.status === 'closed' || g.status === 'passed';
      return !isTerminal && touchesCount > 0 && touchesCount < 5;
    }).length;

    const contactRate = total > 0 ? Math.round((contacted / total) * 100) : 0;
    const conversionRate = total > 0 ? Math.round(((meetings + closed) / total) * 100) : 0;

    return {
      total,
      contacted,
      replied,
      meetings,
      closed,
      unmapped,
      followUpPending,
      contactRate,
      conversionRate,
      newCount: scopedGuests.filter((g) => g.status === 'new').length,
    };
  }, [guests, selectedSetId]);

  const activeSetName = useMemo(() => {
    if (selectedSetId === 'all') return 'All Leads';
    if (selectedSetId === 'unassigned') return 'Unassigned Leads';
    const s = sets.find((set) => set.id === selectedSetId);
    if (!s) return 'Selected Set';
    return s.set_name || `Set #${s.set_number}`;
  }, [selectedSetId, sets]);

  const pipelineCards = [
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
      value: metrics.contacted,
      subtitle: `${metrics.contactRate}% contact rate`,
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
      title: 'Meetings & Closed',
      value: metrics.meetings + metrics.closed,
      subtitle: `${metrics.meetings} meetings · ${metrics.closed} closed`,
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
    <div className="space-y-4">
      {/* 0. Top Pipeline Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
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
      <div className="flex items-center justify-end gap-2">
        {/* Action Controls */}
        <div className="flex items-center gap-2">
          {/* Bulk Batch Actions (Visible when leads are selected) */}
          {selectedIds.length > 0 && (
            <div className="flex items-center gap-2 p-1 px-2 border rounded-[var(--radius-md)] bg-[var(--color-primary-subtle)] animate-in fade-in" style={{ borderColor: 'var(--color-primary)' }}>
              <span className="text-[11px] font-bold" style={{ color: 'var(--color-primary)' }}>
                Batch ({selectedIds.length}):
              </span>

              {/* Batch ICP */}
              <select
                defaultValue=""
                onChange={(e) => {
                  if (e.target.value) {
                    handleUpdateField(selectedIds[0], 'icp_tier', e.target.value);
                    e.target.value = '';
                  }
                }}
                className="custom-select text-[11px] font-semibold bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded px-2.5 py-1 cursor-pointer focus:outline-none"
                style={{ color: 'var(--text-primary)' }}
              >
                <option value="" disabled>Set ICP Tier...</option>
                {ICP_TIERS.map((tier) => (
                  <option key={tier.value} value={tier.value}>
                    {tier.label}
                  </option>
                ))}
              </select>

              {/* Batch Strategy */}
              <select
                defaultValue=""
                onChange={(e) => {
                  if (e.target.value) {
                    handleUpdateField(selectedIds[0], 'outreach_channel', e.target.value);
                    e.target.value = '';
                  }
                }}
                className="custom-select text-[11px] font-semibold bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded px-2.5 py-1 cursor-pointer focus:outline-none"
                style={{ color: 'var(--text-primary)' }}
              >
                <option value="" disabled>Set Strategy...</option>
                {OUTREACH_CHANNELS.map((ch) => (
                  <option key={ch.value} value={ch.value}>
                    {ch.label}
                  </option>
                ))}
              </select>

              {/* Bulk Delete Button */}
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
            <div className="flex items-center gap-1.5">
              <select
                value={selectedSetId}
                onChange={(e) => setSelectedSetId(e.target.value)}
                className="custom-select text-xs px-2.5 py-1.5 border rounded-[var(--radius-md)] font-semibold focus:outline-none cursor-pointer"
                style={{
                  backgroundColor: selectedSetId !== 'all' ? 'var(--color-primary-subtle)' : 'var(--bg-app)',
                  borderColor: selectedSetId !== 'all' ? 'var(--color-primary)' : 'var(--border-subtle)',
                  color: selectedSetId !== 'all' ? 'var(--color-primary)' : 'var(--text-secondary)',
                }}
                title="Filter by Lead Set"
              >
                <option value="all">All Sets ({guests.length})</option>
                <option value="unassigned">Unassigned Leads</option>
                {sets.map((s) => {
                  const count = guests.filter((g) => g.set_id === s.id).length;
                  return (
                    <option key={s.id} value={s.id}>
                      {s.set_name} ({count})
                    </option>
                  );
                })}
              </select>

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

          {/* CSV Import (Downward arrow) */}
          <label
            className="flex items-center gap-1.5 px-3 py-1.5 border rounded-[var(--radius-md)] text-xs font-semibold cursor-pointer transition-colors"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
            title={selectedSetId !== 'all' && selectedSetId !== 'unassigned' ? `Import into ${sets.find(s => s.id === selectedSetId)?.set_name}` : 'Import CSV'}
          >
            <FontAwesomeIcon icon={faArrowDown} className="w-3 h-3" />
            <span>Import</span>
            <input type="file" accept=".csv" onChange={handleImportCSV} className="hidden" />
          </label>

          {/* CSV Export (Outward arrow) */}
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

          {/* Add Lead (Primary) */}
          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-[var(--radius-md)] text-xs font-bold cursor-pointer transition-all shadow-sm"
            style={{
              backgroundColor: 'var(--color-primary)',
              color: '#ffffff',
            }}
          >
            <FontAwesomeIcon icon={faPlus} className="w-3.5 h-3.5" />
            <span>Add Lead</span>
          </button>
        </div>
      </div>

      {/* 2. Strategy Tabs & Filter Bar with Pagination */}
      <div
        className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-2.5 border rounded-[var(--radius-lg)]"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {/* Strategy Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1 lg:pb-0">
          {PIPELINE_TABS.map((tab) => {
            const isActive = activeTab === tab.value;
            const tabCount =
              tab.value === 'all'
                ? guests.length
                : guests.filter((g) => g.outreach_channel === tab.value).length;

            return (
              <button
                key={tab.value}
                onClick={() => setActiveTab(tab.value)}
                className="h-8 flex items-center gap-2 px-3 text-xs font-semibold rounded-[var(--radius-md)] transition-all cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: isActive ? 'var(--color-primary-subtle)' : 'transparent',
                  color: isActive ? 'var(--color-primary)' : 'var(--text-secondary)',
                }}
              >
                <span>{tab.label}</span>
                <span
                  className="rounded-full px-1.5 py-0.2 text-[10px]"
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

        {/* Search, Filters & Pagination Controls */}
        <div className="flex items-center gap-2 flex-wrap justify-between lg:justify-end">
          {/* Quick Search */}
          <div
            className="h-8 flex items-center px-2.5 border rounded-[var(--radius-md)]"
            style={{
              backgroundColor: 'var(--bg-app)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <FontAwesomeIcon
              icon={faMagnifyingGlass}
              className="w-3.5 h-3.5 mr-1.5"
              style={{ color: 'var(--text-muted)' }}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter leads..."
              className="bg-transparent text-xs focus:outline-none w-28 sm:w-36"
              style={{ color: 'var(--text-primary)' }}
            />
          </div>

          {/* Status Select */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="custom-select h-8 text-xs px-2.5 border rounded-[var(--radius-md)] focus:outline-none cursor-pointer font-medium"
            style={{
              backgroundColor: 'var(--bg-app)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <option value="all">All Statuses</option>
            {LEAD_STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>

          {/* ICP Select */}
          <select
            value={icpFilter}
            onChange={(e) => setIcpFilter(e.target.value)}
            className="custom-select h-8 text-xs px-2.5 border rounded-[var(--radius-md)] focus:outline-none cursor-pointer font-medium"
            style={{
              backgroundColor: 'var(--bg-app)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <option value="all">All ICP Tiers</option>
            {ICP_TIERS.map((tier) => (
              <option key={tier.value} value={tier.value}>
                {tier.label}
              </option>
            ))}
          </select>

          {/* Pagination Controls (Top Filter Bar - Always Visible) */}
          <div
            className="h-8 flex items-center gap-1 border rounded-[var(--radius-md)] px-1"
            style={{
              backgroundColor: 'var(--bg-app)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="h-6 w-6 flex items-center justify-center rounded text-xs disabled:opacity-30 disabled:cursor-not-allowed hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
              style={{ color: 'var(--text-secondary)' }}
              title="Previous 30 rows"
            >
              <FontAwesomeIcon icon={faChevronLeft} className="w-2.5 h-2.5" />
            </button>
            <span className="text-[11px] font-bold px-1 whitespace-nowrap" style={{ color: 'var(--text-primary)' }}>
              {currentPage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="h-6 w-6 flex items-center justify-center rounded text-xs disabled:opacity-30 disabled:cursor-not-allowed hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
              style={{ color: 'var(--text-secondary)' }}
              title="Next 30 rows"
            >
              <FontAwesomeIcon icon={faChevronRight} className="w-2.5 h-2.5" />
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
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse" style={{ fontSize: 'var(--text-xs)' }}>
            <thead>
              <tr
                className="border-b"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-muted)',
                }}
              >
                <th className="p-3 w-8">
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
                <th className="p-3 font-bold">Name</th>
                <th className="p-3 font-bold">Company</th>
                <th className="p-3 font-bold">Designation</th>
                <th className="p-3 font-bold">Email</th>
                <th className="p-3 font-bold">Socials</th>
                <th className="p-3 font-bold">ICP Tier</th>
                <th className="p-3 font-bold">Strategy</th>
                <th className="p-3 font-bold">Status</th>
                <th className="p-3 font-bold">Follow-ups (5)</th>
                <th className="p-3 font-bold w-36">Notes</th>
                <th className="p-3 font-bold text-right">Actions</th>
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
                    LEAD_STATUSES.find((s) => s.value === guest.status) || LEAD_STATUSES[0];

                  return (
                    <tr
                      key={guest.id}
                      className="transition-colors hover:bg-[var(--bg-surface-hover)]"
                      style={{
                        backgroundColor: isSelected ? 'var(--color-primary-subtle)' : 'transparent',
                      }}
                    >
                      {/* Select Checkbox */}
                      <td className="p-3">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleSelectOne(guest.id)}
                          className="cursor-pointer"
                        />
                      </td>

                      {/* Name */}
                      <td className="p-3">
                        <div className="font-bold text-[var(--text-primary)] leading-tight whitespace-nowrap">
                          {guest.name}
                        </div>
                      </td>

                      {/* Company */}
                      <td className="p-3">
                        <div className="text-[var(--text-secondary)] font-medium leading-tight whitespace-nowrap">
                          {guest.company || '—'}
                        </div>
                      </td>

                      {/* Designation (Imported via CSV) */}
                      <td className="p-3">
                        <div className="text-[var(--text-secondary)] font-medium leading-tight whitespace-nowrap">
                          {guest.role || '—'}
                        </div>
                      </td>

                      {/* Email (Inline editable with copy and manage modal) */}
                      <td className="p-3">
                        <div className="flex items-center gap-1.5 min-w-[200px] max-w-[240px]">
                          <div className="relative flex-1 flex items-center">
                            <input
                              type="email"
                              defaultValue={guest.email || ''}
                              key={guest.email || 'empty'}
                              onBlur={(e) => {
                                if (e.target.value !== (guest.email || '')) {
                                  handleUpdateField(guest.id, 'email', e.target.value);
                                }
                              }}
                              placeholder="Add email..."
                              title={guest.email || 'Add email...'}
                              className="w-full text-[11px] bg-transparent border-b border-transparent hover:border-[var(--border-subtle)] focus:border-[var(--color-primary)] focus:outline-none px-1 py-0.5 truncate"
                              style={{ color: guest.email ? 'var(--text-primary)' : 'var(--text-muted)' }}
                            />
                          </div>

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
                              className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer"
                              title={copiedEmailId === guest.id ? 'Copied!' : 'Copy email'}
                            >
                              <FontAwesomeIcon
                                icon={copiedEmailId === guest.id ? faCheck : faCopy}
                                className={`w-3 h-3 ${copiedEmailId === guest.id ? 'text-[var(--color-primary)]' : ''}`}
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
                            className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--color-primary)] hover:bg-[var(--color-primary-subtle)] transition-colors cursor-pointer"
                            title="Manage multiple emails"
                          >
                            <FontAwesomeIcon icon={faPlus} className="w-2.5 h-2.5" />
                          </button>
                        </div>
                      </td>

                      {/* Socials & Links (Strict 3-column aligned grid with gaps) */}
                      <td className="p-3">
                        <div className="flex items-center gap-1.5 w-[76px]">
                          {/* Slot 1: YouTube */}
                          <div className="w-5 h-5 flex items-center justify-center flex-none">
                            {guest.youtube ? (
                              <a
                                href={guest.youtube.startsWith('http') ? guest.youtube : `https://${guest.youtube}`}
                                target="_blank"
                                rel="noreferrer"
                                title="YouTube Channel"
                                className="w-5 h-5 flex items-center justify-center rounded hover:bg-[var(--bg-surface-hover)] transition-colors"
                                style={{ color: '#FF0000' }}
                              >
                                <FontAwesomeIcon icon={faYoutube} className="w-3.5 h-3.5" />
                              </a>
                            ) : null}
                          </div>

                          {/* Slot 2: LinkedIn */}
                          <div className="w-5 h-5 flex items-center justify-center flex-none">
                            {guest.linkedin ? (
                              <a
                                href={guest.linkedin.startsWith('http') ? guest.linkedin : `https://${guest.linkedin}`}
                                target="_blank"
                                rel="noreferrer"
                                title="LinkedIn Profile"
                                className="w-5 h-5 flex items-center justify-center rounded hover:bg-[var(--bg-surface-hover)] transition-colors"
                                style={{ color: '#0A66C2' }}
                              >
                                <FontAwesomeIcon icon={faLinkedin} className="w-3.5 h-3.5" />
                              </a>
                            ) : null}
                          </div>

                          {/* Slot 3: Website */}
                          <div className="w-5 h-5 flex items-center justify-center flex-none">
                            {guest.website ? (
                              <a
                                href={guest.website.startsWith('http') ? guest.website : `https://${guest.website}`}
                                target="_blank"
                                rel="noreferrer"
                                title="Website"
                                className="w-5 h-5 flex items-center justify-center rounded hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] transition-colors text-[var(--text-muted)]"
                              >
                                <FontAwesomeIcon icon={faGlobe} className="w-3.5 h-3.5" />
                              </a>
                            ) : null}
                          </div>
                        </div>
                      </td>

                      {/* ICP Tier */}
                      <td className="p-3">
                        <CustomDropdown
                          value={guest.icp_tier || 'unmapped'}
                          options={ICP_TIERS}
                          onChange={(val) => handleUpdateField(guest.id, 'icp_tier', val)}
                        />
                      </td>

                      {/* Outreach Strategy */}
                      <td className="p-3">
                        <CustomDropdown
                          value={guest.outreach_channel || 'unmapped'}
                          options={OUTREACH_CHANNELS}
                          onChange={(val) => handleUpdateField(guest.id, 'outreach_channel', val)}
                        />
                      </td>

                      {/* Status */}
                      <td className="p-3">
                        <CustomDropdown
                          value={guest.status || 'new'}
                          options={LEAD_STATUSES}
                          isStatus={true}
                          onChange={(val) => handleUpdateField(guest.id, 'status', val)}
                        />
                      </td>

                      {/* Follow-ups */}
                      <td className="p-3">
                        <TouchesTracker
                          touches={guest.touches || []}
                          onChange={(newTouches) => handleUpdateField(guest.id, 'touches', newTouches)}
                        />
                      </td>

                      {/* Notes (View notes button that opens modal) */}
                      <td className="p-3">
                        <button
                          type="button"
                          onClick={() => setEditingNotesLead(guest)}
                          className="flex items-center gap-1.5 px-2.5 py-1 rounded-[var(--radius-md)] text-xs font-semibold cursor-pointer transition-colors border hover:bg-[var(--bg-surface-hover)] whitespace-nowrap"
                          style={{
                            borderColor: 'var(--border-subtle)',
                            backgroundColor: guest.notes?.trim() ? 'var(--color-primary-subtle)' : 'var(--bg-app)',
                            color: guest.notes?.trim() ? 'var(--color-primary)' : 'var(--text-secondary)',
                          }}
                          title={guest.notes?.trim() ? guest.notes : 'Click to add notes'}
                        >
                          <FontAwesomeIcon icon={faNoteSticky} style={{ width: '11px', height: '11px' }} />
                          <span>{guest.notes?.trim() ? 'View notes' : 'Add notes'}</span>
                        </button>
                      </td>

                      {/* Actions */}
                      <td className="p-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleDelete(guest.id)}
                          className="p-1.5 rounded-[var(--radius-sm)] transition-colors cursor-pointer text-[var(--text-muted)] hover:text-red-500 hover:bg-[rgba(239,68,68,0.08)] flex items-center justify-center ml-auto"
                          title="Delete Lead"
                        >
                          <FontAwesomeIcon icon={faTrashCan} className="w-3.5 h-3.5" />
                        </button>
                      </td>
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
            Showing {filteredGuests.length} of {guests.length} leads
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

      {/* View & Edit Lead Notes Modal */}
      {editingNotesLead && (
        <LeadNotesModal
          isOpen={!!editingNotesLead}
          leadName={editingNotesLead.name}
          leadCompany={editingNotesLead.company}
          initialNotes={editingNotesLead.notes || ''}
          onClose={() => setEditingNotesLead(null)}
          onSave={async (newNotes) => {
            if (editingNotesLead) {
              await handleUpdateField(editingNotesLead.id, 'notes', newNotes);
            }
          }}
        />
      )}
    </div>
  );
}
