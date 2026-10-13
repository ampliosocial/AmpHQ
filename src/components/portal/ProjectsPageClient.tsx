'use client';

import React, { useState, useMemo } from 'react';
import { ClientProject, ClientActiveProfile } from '@/types/portal';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faTableList,
  faColumns,
  faSearch,
  faListCheck,
  faPlus,
  faPenToSquare,
  faTrash,
  faCheck,
  faXmark,
  faCalendarDays,
  faTag,
} from '@fortawesome/free-solid-svg-icons';
import ConfirmationModal from './ConfirmationModal';

interface ProjectsPageClientProps {
  initialProjects: ClientProject[];
  companyName?: string;
  clientProfile?: ClientActiveProfile;
  clientId?: string;
  canManage?: boolean;
  onAddProject?: (project: Partial<ClientProject>) => Promise<void>;
  onEditProject?: (project: Partial<ClientProject>) => Promise<void>;
  onDeleteProject?: (projectId: string) => Promise<void>;
}

type ProjectViewTab = 'table' | 'board';

export default function ProjectsPageClient({
  initialProjects,
  canManage = false,
  onAddProject,
  onEditProject,
  onDeleteProject,
}: ProjectsPageClientProps) {
  const [projects, setProjects] = useState<ClientProject[]>(initialProjects);

  const [activeTab, setActiveTab] = useState<ProjectViewTab>('board');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedProject, setSelectedProject] = useState<ClientProject | null>(projects[0] || null);

  // In-card editing state
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [editCardTitle, setEditCardTitle] = useState('');
  const [editCardDescription, setEditCardDescription] = useState('');
  const [editCardType, setEditCardType] = useState<ClientProject['type']>('Long Form');
  const [editCardDueDate, setEditCardDueDate] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  // Drag and drop state
  const [draggedProjectId, setDraggedProjectId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<ClientProject['status'] | null>(null);

  // Inline creation card state per column
  const [addingInColumn, setAddingInColumn] = useState<ClientProject['status'] | null>(null);
  const [inlineTitle, setInlineTitle] = useState('');
  const [inlineType, setInlineType] = useState<ClientProject['type']>('Long Form');
  const [inlineDescription, setInlineDescription] = useState('');
  const [inlineDueDate, setInlineDueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [isSavingInline, setIsSavingInline] = useState(false);

  const handleStartInlineAdd = (status: ClientProject['status']) => {
    setAddingInColumn(status);
    setInlineTitle('');
    setInlineType('Long Form');
    setInlineDescription('');
    setInlineDueDate(new Date().toISOString().slice(0, 10));
  };

  const handleCancelInlineAdd = () => {
    setAddingInColumn(null);
    setInlineTitle('');
    setInlineDescription('');
  };

  const handleSaveInlineProject = async (status: ClientProject['status']) => {
    if (!inlineTitle.trim() || isSavingInline) return;
    try {
      setIsSavingInline(true);
      const generatedId = `proj-${Date.now()}`;
      const newProjectData: Partial<ClientProject> & { id: string } = {
        id: generatedId,
        title: inlineTitle.trim(),
        type: inlineType,
        description: inlineDescription.trim(),
        status,
        currentMilestone: 'Initial Cut',
        progress: 10,
        assignedEditor: 'Production Squad',
        dueDate: inlineDueDate || new Date().toISOString().slice(0, 10),
      };

      if (onAddProject) {
        await onAddProject(newProjectData);
      }

      const created: ClientProject = {
        id: generatedId,
        title: inlineTitle.trim(),
        type: inlineType,
        description: inlineDescription.trim(),
        status,
        currentMilestone: 'Initial Cut',
        progress: 10,
        assignedEditor: 'Production Squad',
        dueDate: inlineDueDate || new Date().toISOString().slice(0, 10),
        deliverables: [],
        revisionsCount: 0,
        totalRevisions: 3,
      };

      setProjects((prev) => [created, ...prev]);
      handleCancelInlineAdd();
    } finally {
      setIsSavingInline(false);
    }
  };

  const handleStartEditCard = (proj: ClientProject, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setEditingCardId(proj.id);
    setEditCardTitle(proj.title);
    setEditCardDescription(proj.description || '');
    setEditCardType(proj.type);
    setEditCardDueDate(proj.dueDate || new Date().toISOString().slice(0, 10));
  };

  const handleCancelEditCard = (e?: React.SyntheticEvent) => {
    if (e) e.stopPropagation();
    setEditingCardId(null);
    setEditCardTitle('');
    setEditCardDescription('');
  };

  const handleSaveEditCard = async (projId: string, e?: React.SyntheticEvent) => {
    if (e) e.stopPropagation();
    if (!editCardTitle.trim() || isSavingEdit) return;

    try {
      setIsSavingEdit(true);
      const updatedFields: Partial<ClientProject> = {
        id: projId,
        title: editCardTitle.trim(),
        description: editCardDescription.trim(),
        type: editCardType,
        dueDate: editCardDueDate,
      };

      if (onEditProject) {
        await onEditProject(updatedFields);
      }

      setProjects((prev) =>
        prev.map((p) => (p.id === projId ? ({ ...p, ...updatedFields } as ClientProject) : p))
      );
      if (selectedProject?.id === projId) {
        setSelectedProject((prev) => (prev ? ({ ...prev, ...updatedFields } as ClientProject) : null));
      }
      setEditingCardId(null);
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleDragStart = (e: React.DragEvent, projId: string) => {
    // Don't drag if card is in edit mode
    if (editingCardId === projId) {
      e.preventDefault();
      return;
    }
    setDraggedProjectId(projId);
    e.dataTransfer.setData('text/plain', projId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragEnd = () => {
    setDraggedProjectId(null);
    setDragOverColumn(null);
  };

  const handleDragOverColumn = (e: React.DragEvent, status: ClientProject['status']) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverColumn !== status) {
      setDragOverColumn(status);
    }
  };

  const handleDragLeaveColumn = (e: React.DragEvent, status: ClientProject['status']) => {
    // Only reset if leaving current column container
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    if (dragOverColumn === status) {
      setDragOverColumn(null);
    }
  };

  const handleDropColumn = async (e: React.DragEvent, targetStatus: ClientProject['status']) => {
    e.preventDefault();
    setDragOverColumn(null);
    const projId = e.dataTransfer.getData('text/plain') || draggedProjectId;
    if (!projId) return;

    const targetProject = projects.find((p) => p.id === projId);
    if (!targetProject || targetProject.status === targetStatus) {
      setDraggedProjectId(null);
      return;
    }

    // Optimistically update status
    setProjects((prev) =>
      prev.map((p) => (p.id === projId ? { ...p, status: targetStatus } : p))
    );
    if (selectedProject?.id === projId) {
      setSelectedProject((prev) => (prev ? { ...prev, status: targetStatus } : null));
    }
    setDraggedProjectId(null);

    // Persist via onEditProject server action if available
    if (onEditProject) {
      try {
        await onEditProject({
          id: projId,
          status: targetStatus,
        });
      } catch (err) {
        console.error('Failed to update project status via drag and drop:', err);
      }
    }
  };

  const [projectToDelete, setProjectToDelete] = useState<string | null>(null);

  const handleDelete = (projId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setProjectToDelete(projId);
  };

  const confirmDeleteProject = async () => {
    if (!projectToDelete) return;
    const projId = projectToDelete;
    if (onDeleteProject) {
      await onDeleteProject(projId);
    }
    setProjects((prev) => prev.filter((p) => p.id !== projId));
    if (selectedProject?.id === projId) {
      setSelectedProject(null);
    }
    if (editingCardId === projId) {
      setEditingCardId(null);
    }
    setProjectToDelete(null);
  };

  // Status mapping to Huly badges & colors
  const getStatusBadge = (status: ClientProject['status']) => {
    switch (status) {
      case 'In Production':
        return {
          bg: 'rgba(59, 130, 246, 0.1)',
          text: '#2563eb',
          dot: '#3b82f6',
          label: 'In Production',
        };
      case 'Review & Approval':
        return {
          bg: 'rgba(234, 179, 8, 0.12)',
          text: '#ca8a04',
          dot: '#eab308',
          label: 'Review & Approval',
        };
      case 'Revision Requested':
        return {
          bg: 'rgba(239, 68, 68, 0.1)',
          text: '#dc2626',
          dot: '#ef4444',
          label: 'Revision Requested',
        };
      case 'Approved':
        return {
          bg: 'rgba(16, 185, 129, 0.12)',
          text: '#059669',
          dot: '#10b981',
          label: 'Approved',
        };
      case 'Completed':
        return {
          bg: 'rgba(100, 202, 117, 0.15)',
          text: '#16a34a',
          dot: '#64ca75',
          label: 'Completed',
        };
      default:
        return {
          bg: 'rgba(120, 113, 108, 0.1)',
          text: '#78716c',
          dot: '#78716c',
          label: status,
        };
    }
  };

  const filteredProjects = useMemo(() => {
    return projects.filter((p) => {
      const matchesSearch =
        p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.currentMilestone.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesStatus =
        statusFilter === 'all' || p.status.toLowerCase() === statusFilter.toLowerCase();

      return matchesSearch && matchesStatus;
    });
  }, [projects, searchQuery, statusFilter]);

  // Status icons matching exact Huly IconUnstarted, IconStarted, IconCompleted, IconCanceled
  function StatusIcon({ type, className = 'w-3.5 h-3.5' }: { type: 'todo' | 'progress' | 'done' | 'canceled'; className?: string }) {
    switch (type) {
      case 'todo':
        return (
          <svg viewBox="0 0 16 16" fill="none" className={`${className} shrink-0 text-[#758595]`}>
            <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.75" />
          </svg>
        );
      case 'progress':
        return (
          <svg viewBox="0 0 16 16" fill="currentColor" className={`${className} shrink-0 text-[#2E7CC7] dark:text-[#5195D7]`}>
            <path
              fillRule="evenodd"
              clipRule="evenodd"
              d="M8 14C11.3137 14 14 11.3137 14 8C14 4.68629 11.3137 2 8 2C4.68629 2 2 4.68629 2 8C2 11.3137 4.68629 14 8 14ZM8 15C11.866 15 15 11.866 15 8C15 4.13401 11.866 1 8 1C4.13401 1 1 4.13401 1 8C1 11.866 4.13401 15 8 15Z"
            />
            <path d="M8 3.5 A4.5 4.5 0 0 1 8 12.5 Z" />
          </svg>
        );
      case 'done':
        return (
          <svg viewBox="0 0 16 16" fill="none" className={`${className} shrink-0 text-[#60B96E] dark:text-[#719C40]`}>
            <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.75" />
            <path d="M5.5 8.25 L7.25 10 L11 6" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        );
      case 'canceled':
        return (
          <svg viewBox="0 0 16 16" fill="none" className={`${className} shrink-0 text-[#939395]`}>
            <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.75" />
            <path d="M5.75 5.75 L10.25 10.25 M10.25 5.75 L5.75 10.25" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        );
    }
  }

  // Kanban board column headers matching Huly Tracker exact palette
  const boardColumns: {
    status: ClientProject['status'];
    title: string;
    headerStyle: React.CSSProperties;
    headerTextColor: string;
    iconType: 'todo' | 'progress' | 'done' | 'canceled';
  }[] = [
    {
      status: 'Review & Approval',
      title: 'Todo',
      headerStyle: {
        backgroundColor: '#E2E5EA',
        borderColor: '#D3D8E0',
      },
      headerTextColor: 'text-[#1F2937]',
      iconType: 'todo',
    },
    {
      status: 'In Production',
      title: 'In Progress',
      headerStyle: {
        backgroundColor: '#DBEAFA',
        borderColor: '#BFD7F5',
      },
      headerTextColor: 'text-[#1D4ED8]',
      iconType: 'progress',
    },
    {
      status: 'Completed',
      title: 'Done',
      headerStyle: {
        backgroundColor: '#E6EFCB',
        borderColor: '#D4E2AF',
      },
      headerTextColor: 'text-[#365314]',
      iconType: 'done',
    },
    {
      status: 'Revision Requested',
      title: 'Canceled',
      headerStyle: {
        backgroundColor: '#ECECEE',
        borderColor: '#DFDFE2',
      },
      headerTextColor: 'text-[#374151]',
      iconType: 'canceled',
    },
  ];

  return (
    <div className="h-full flex flex-col space-y-3">
      {/* 1. SpaceHeader Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-end gap-3 pb-2.5 border-b border-[var(--border-subtle)]">
        {/* View Switcher, Filter, & SearchBar */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Search Input */}
          <div className="relative flex items-center">
            <FontAwesomeIcon
              icon={faSearch}
              className="absolute left-2.5 w-3 h-3 text-[var(--text-muted)] pointer-events-none"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search deliverables..."
              className="h-8 pl-8 pr-3 text-xs rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--color-primary)] w-44 sm:w-56"
            />
          </div>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-8 px-2.5 rounded-lg text-xs font-medium bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--color-primary)] cursor-pointer"
          >
            <option value="all">All Statuses</option>
            <option value="In Production">In Production</option>
            <option value="Review & Approval">Review & Approval</option>
            <option value="Revision Requested">Revision Requested</option>
            <option value="Completed">Completed</option>
          </select>

          {/* Viewlet Mode Selector: Table List vs Kanban Board */}
          <div className="flex items-center p-0.5 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => setActiveTab('table')}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'table'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs font-bold'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <FontAwesomeIcon icon={faTableList} className="w-3 h-3" />
              <span>List</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('board')}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'board'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs font-bold'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <FontAwesomeIcon icon={faColumns} className="w-3 h-3" />
              <span>Board</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. Main Work Content Area (Table List or Kanban Board) */}
      <div className={`flex-1 flex flex-col min-h-[560px] ${
        activeTab === 'table'
          ? 'rounded-xl border border-[var(--border-subtle)] overflow-hidden bg-[var(--bg-surface)] shadow-xs'
          : 'bg-transparent border-0 shadow-none'
      }`}>
        {/* ===================== VIEW 1: TABLE LIST ===================== */}
        {activeTab === 'table' && (
          <div className="flex-1 flex flex-col min-h-0">
            <div className="overflow-x-auto flex-1">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)] font-bold select-none sticky top-0 z-10">
                  <tr>
                    <th className="py-2.5 px-4 w-12">#</th>
                    <th className="py-2.5 px-4">Title & Scope</th>
                    <th className="py-2.5 px-4 w-40">Status</th>
                    <th className="py-2.5 px-4 w-44">Current Milestone</th>
                    <th className="py-2.5 px-4 w-32">Progress</th>
                    <th className="py-2.5 px-4 w-28">Assigned</th>
                    <th className="py-2.5 px-4 w-28">Due Date</th>
                    <th className="py-2.5 px-4 w-24 text-right">Revisions</th>
                    {canManage && <th className="py-2.5 px-4 w-24 text-right">Actions</th>}
                  </tr>
                </thead>

                <tbody className="divide-y divide-[var(--border-subtle)] text-[var(--text-secondary)]">
                  {filteredProjects.length === 0 ? (
                    <tr>
                      <td colSpan={canManage ? 9 : 8} className="py-12 text-center text-xs text-[var(--text-muted)]">
                        No projects or deliverables found.
                      </td>
                    </tr>
                  ) : (
                    filteredProjects.map((proj, idx) => {
                      const badge = getStatusBadge(proj.status);
                      const isSelected = selectedProject?.id === proj.id;

                      return (
                        <tr
                          key={proj.id}
                          onClick={() => setSelectedProject(proj)}
                          className={`hover:bg-[var(--bg-subtle)]/70 transition-colors cursor-pointer group ${
                            isSelected ? 'bg-[var(--color-primary)]/5' : ''
                          }`}
                        >
                          <td className="py-3 px-4 font-mono text-[11px] text-[var(--text-muted)]">
                            {idx + 1}
                          </td>

                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-xs text-[var(--text-primary)] group-hover:text-[var(--color-primary)] transition-colors">
                                {proj.title}
                              </span>
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[var(--bg-subtle)] text-[var(--text-muted)] border border-[var(--border-subtle)]">
                                {proj.type}
                              </span>
                            </div>
                            <p className="text-[11px] text-[var(--text-muted)] mt-0.5 line-clamp-1">
                              {proj.description}
                            </p>
                          </td>

                          <td className="py-3 px-4">
                            <span
                              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold"
                              style={{
                                backgroundColor: badge.bg,
                                color: badge.text,
                              }}
                            >
                              <span
                                className="w-1.5 h-1.5 rounded-full"
                                style={{ backgroundColor: badge.dot }}
                              />
                              {badge.label}
                            </span>
                          </td>

                          <td className="py-3 px-4">
                            <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-primary)]">
                              <FontAwesomeIcon icon={faListCheck} className="w-3 h-3 text-[var(--color-primary)]" />
                              <span className="truncate">{proj.currentMilestone}</span>
                            </div>
                          </td>

                          <td className="py-3 px-4">
                            <div className="space-y-1">
                              <div className="flex justify-between text-[10px] font-mono font-semibold text-[var(--text-muted)]">
                                <span>{proj.progress}%</span>
                              </div>
                              <div className="w-full bg-[var(--border-subtle)] h-1.5 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-[var(--color-primary)] rounded-full transition-all duration-300"
                                  style={{ width: `${proj.progress}%` }}
                                />
                              </div>
                            </div>
                          </td>

                          <td className="py-3 px-4 text-[11px] font-medium text-[var(--text-secondary)] truncate">
                            {proj.assignedEditor}
                          </td>

                          <td className="py-3 px-4 font-mono text-[11px] text-[var(--text-muted)]">
                            {proj.dueDate}
                          </td>

                          <td className="py-3 px-4 text-right font-mono text-[11px] font-semibold text-[var(--text-secondary)]">
                            {proj.revisionsCount}/{proj.totalRevisions}
                          </td>

                          {canManage && (
                            <td className="py-3 px-4 text-right">
                              <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    setActiveTab('board');
                                    handleStartEditCard(proj, e);
                                  }}
                                  className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--color-primary)] hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
                                  title="Edit Project"
                                >
                                  <FontAwesomeIcon icon={faPenToSquare} className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => handleDelete(proj.id, e)}
                                  className="p-1 rounded text-rose-500 hover:text-rose-600 hover:bg-rose-500/10 transition-colors cursor-pointer"
                                  title="Delete Project"
                                >
                                  <FontAwesomeIcon icon={faTrash} className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Bottom Drawer / Selected Project Inspection Panel */}
            {selectedProject && (
              <div className="p-4 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)]/40 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: getStatusBadge(selectedProject.status).dot }}
                  />
                  <div>
                    <h4 className="text-xs font-bold text-[var(--text-primary)]">
                      {selectedProject.title}
                    </h4>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Service: {selectedProject.type} {selectedProject.dueDate ? `• Due: ${selectedProject.dueDate}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <a
                    href="/portal/reviews"
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] border border-[var(--border-subtle)] text-[var(--text-primary)] transition-colors cursor-pointer"
                  >
                    Review Cuts
                  </a>
                  <a
                    href="/portal/communication"
                    className="px-3 py-1.5 rounded-lg text-xs font-bold bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary)]/90 transition-colors"
                  >
                    Message Editor
                  </a>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ===================== VIEW 2: KANBAN BOARD ===================== */}
        {activeTab === 'board' && (
          <div className="flex-1 overflow-x-auto min-h-0">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 h-full min-w-[960px] pb-4">
              {boardColumns.map((col) => {
                const colProjects = filteredProjects.filter((p) => {
                  if (col.status === 'Revision Requested') {
                    return p.status === 'Revision Requested';
                  }
                  return p.status === col.status;
                });

                const isOverThisCol = dragOverColumn === col.status;

                return (
                  <div
                    key={col.status}
                    onDragOver={(e) => handleDragOverColumn(e, col.status)}
                    onDragLeave={(e) => handleDragLeaveColumn(e, col.status)}
                    onDrop={(e) => handleDropColumn(e, col.status)}
                    className={`flex flex-col rounded-2xl p-1.5 transition-all duration-150 space-y-3 ${
                      isOverThisCol
                        ? 'bg-[var(--color-primary)]/5 ring-2 ring-[var(--color-primary)]/30 rounded-2xl'
                        : 'bg-transparent'
                    }`}
                  >
                    {/* 1. Pill Column Header matching Huly Tracker palette */}
                    <div
                      style={col.headerStyle}
                      className="flex items-center justify-between px-3 py-1.5 rounded-xl border shadow-2xs"
                    >
                      <div className="flex items-center gap-2">
                        <StatusIcon type={col.iconType} className="w-3.5 h-3.5" />
                        <span className={`text-xs font-semibold ${col.headerTextColor}`}>
                          {col.title}
                        </span>
                        <span className="text-xs font-mono font-medium px-0.5 text-[#5A667E] dark:text-[#8E99AF]">
                          {colProjects.length}
                        </span>
                      </div>

                      {canManage && (
                        <button
                          type="button"
                          onClick={() => {
                            if (addingInColumn === col.status) {
                              handleCancelInlineAdd();
                            } else {
                              handleStartInlineAdd(col.status);
                            }
                          }}
                          className={`w-5 h-5 rounded-md flex items-center justify-center transition-colors cursor-pointer ${
                            addingInColumn === col.status
                              ? 'bg-[var(--color-primary)] text-white shadow-xs'
                              : 'text-[#5A667E] hover:text-[#0F121A] hover:bg-black/5 dark:hover:bg-white/10'
                          }`}
                          title={`Add card to ${col.title}`}
                        >
                          <FontAwesomeIcon icon={faPlus} className="w-2.5 h-2.5" />
                        </button>
                      )}
                    </div>

                    {/* 2. Column Cards Stream */}
                    <div className="flex-1 space-y-3 overflow-y-auto overflow-x-hidden p-1 min-h-[140px]">
                      {/* Inline Creation Card */}
                      {addingInColumn === col.status && (
                        <div
                          className="p-3.5 rounded-xl border border-[#E5E7EB] bg-white shadow-sm space-y-2.5 animate-in fade-in zoom-in-95 duration-150"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {/* Header row with Service dropdown & Date input */}
                          <div className="flex items-center justify-between gap-1.5">
                            <div className="relative flex-1">
                              <select
                                value={inlineType}
                                onChange={(e) => setInlineType(e.target.value as ClientProject['type'])}
                                className="w-full h-7 pl-2.5 pr-6 rounded-md text-[11px] font-semibold bg-[#F3F4F6] hover:bg-[#E5E7EB] border border-[#E5E7EB] text-[#1F2937] focus:outline-none cursor-pointer transition-colors"
                              >
                                <option value="Podcast">Podcast</option>
                                <option value="Long Form">Long Form</option>
                                <option value="Short Form">Short Form</option>
                                <option value="Thumbnail">Thumbnail</option>
                              </select>
                            </div>

                            <input
                              type="date"
                              value={inlineDueDate}
                              onChange={(e) => setInlineDueDate(e.target.value)}
                              className="h-7 px-2.5 rounded-md text-[11px] font-medium font-sans bg-[#F3F4F6] hover:bg-[#E5E7EB] border border-[#E5E7EB] text-[#374151] focus:outline-none cursor-pointer transition-colors"
                            />
                          </div>

                          {/* Title Input */}
                          <div>
                            <input
                              type="text"
                              autoFocus
                              placeholder="Title..."
                              value={inlineTitle}
                              onChange={(e) => setInlineTitle(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleSaveInlineProject(col.status);
                                } else if (e.key === 'Escape') {
                                  handleCancelInlineAdd();
                                }
                              }}
                              className="w-full px-1 py-1 text-[13.5px] font-semibold bg-transparent border-0 outline-none text-[#111827] placeholder:text-[#9CA3AF] placeholder:font-normal focus:ring-0"
                            />
                          </div>

                          {/* Description Input */}
                          <div>
                            <textarea
                              rows={2}
                              placeholder="Description..."
                              value={inlineDescription}
                              onChange={(e) => setInlineDescription(e.target.value)}
                              className="w-full px-1 py-1 text-xs bg-transparent border-0 outline-none text-[#374151] placeholder:text-[#9CA3AF] focus:ring-0 resize-none"
                            />
                          </div>

                          {/* Footer Action Buttons */}
                          <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-[#F3F4F6]">
                            <button
                              type="button"
                              onClick={handleCancelInlineAdd}
                              disabled={isSavingInline}
                              className="h-7 px-3 rounded-md text-[11px] font-medium text-[#4B5563] hover:text-[#111827] hover:bg-[#F3F4F6] transition-colors cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={!inlineTitle.trim() || isSavingInline}
                              onClick={() => handleSaveInlineProject(col.status)}
                              className="h-7 px-3 rounded-md text-[11px] font-medium bg-[#2563EB] text-white hover:bg-[#1D4ED8] transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shadow-xs"
                            >
                              <FontAwesomeIcon icon={faCheck} className="w-2.5 h-2.5" />
                              <span>{isSavingInline ? 'Adding...' : 'Add Card'}</span>
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Rendered Project Cards - Only Title, Description, Date, and Services */}
                      {colProjects.map((p) => {
                        const isSelected = selectedProject?.id === p.id;
                        const isEditingThisCard = editingCardId === p.id;
                        const isBeingDragged = draggedProjectId === p.id;

                        // Inline Edit Mode inside the card
                        if (isEditingThisCard) {
                          return (
                            <div
                              key={p.id}
                              className="p-3.5 rounded-xl border-2 border-[#3B82F6] bg-white shadow-md space-y-2.5 animate-in fade-in zoom-in-95 duration-150"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {/* Header row: Service and Date */}
                              <div className="flex items-center justify-between gap-1.5">
                                <div className="relative flex-1">
                                  <select
                                    value={editCardType}
                                    onChange={(e) => setEditCardType(e.target.value as ClientProject['type'])}
                                    className="w-full h-7 pl-2.5 pr-6 rounded-md text-[11px] font-semibold bg-[#F3F4F6] hover:bg-[#E5E7EB] border border-[#E5E7EB] text-[#1F2937] focus:outline-none cursor-pointer transition-colors"
                                  >
                                    <option value="Podcast">Podcast</option>
                                    <option value="Long Form">Long Form</option>
                                    <option value="Short Form">Short Form</option>
                                    <option value="Thumbnail">Thumbnail</option>
                                  </select>
                                </div>

                                <input
                                  type="date"
                                  value={editCardDueDate}
                                  onChange={(e) => setEditCardDueDate(e.target.value)}
                                  className="h-7 px-2.5 rounded-md text-[11px] font-medium font-sans bg-[#F3F4F6] hover:bg-[#E5E7EB] border border-[#E5E7EB] text-[#374151] focus:outline-none cursor-pointer transition-colors"
                                />
                              </div>

                              {/* Title Input */}
                              <div>
                                <input
                                  type="text"
                                  autoFocus
                                  placeholder="Title..."
                                  value={editCardTitle}
                                  onChange={(e) => setEditCardTitle(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      handleSaveEditCard(p.id, e);
                                    } else if (e.key === 'Escape') {
                                      handleCancelEditCard(e);
                                    }
                                  }}
                                  className="w-full px-1 py-1 text-[13.5px] font-semibold bg-transparent border-0 outline-none text-[#111827] placeholder:text-[#9CA3AF] focus:ring-0"
                                />
                              </div>

                              {/* Description Input */}
                              <div>
                                <textarea
                                  rows={2}
                                  placeholder="Description..."
                                  value={editCardDescription}
                                  onChange={(e) => setEditCardDescription(e.target.value)}
                                  className="w-full px-1 py-1 text-xs bg-transparent border-0 outline-none text-[#374151] placeholder:text-[#9CA3AF] focus:ring-0 resize-none"
                                />
                              </div>

                              {/* Footer Action Buttons */}
                              <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-[#F3F4F6]">
                                <button
                                  type="button"
                                  onClick={handleCancelEditCard}
                                  disabled={isSavingEdit}
                                  className="h-7 px-3 rounded-md text-[11px] font-medium text-[#4B5563] hover:text-[#111827] hover:bg-[#F3F4F6] transition-colors cursor-pointer"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  disabled={!editCardTitle.trim() || isSavingEdit}
                                  onClick={(e) => handleSaveEditCard(p.id, e)}
                                  className="h-7 px-3.5 rounded-md text-[11px] font-medium bg-[#2563EB] text-white hover:bg-[#1D4ED8] transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shadow-xs"
                                >
                                  <FontAwesomeIcon icon={faCheck} className="w-2.5 h-2.5" />
                                  <span>{isSavingEdit ? 'Saving...' : 'Save'}</span>
                                </button>
                              </div>
                            </div>
                          );
                        }

                        // Normal Card View: Only Title, Description, Date, and Service
                        return (
                          <div
                            key={p.id}
                            draggable={!isEditingThisCard}
                            onDragStart={(e) => handleDragStart(e, p.id)}
                            onDragEnd={handleDragEnd}
                            onClick={() => setSelectedProject(p)}
                            className={`p-3.5 rounded-xl border transition-all cursor-grab active:cursor-grabbing space-y-2 group relative select-none ${
                              isBeingDragged
                                ? 'opacity-40 scale-[0.98] border-dashed border-[#2563EB] bg-[#EFF6FF]'
                                : isSelected
                                ? 'bg-[#F0F5FF] border-2 border-[#3B82F6] shadow-sm'
                                : 'bg-white hover:bg-[#FAFBFD] border-[#E5E7EB] hover:border-[#D1D5DB] shadow-xs'
                            }`}
                          >
                            {/* Card Top Row: Service Pill and Edit/Delete Actions */}
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#F3F4F6] text-[#374151] border border-[#E5E7EB]">
                                <FontAwesomeIcon icon={faTag} className="w-2.5 h-2.5 text-[#6B7280]" />
                                <span className="truncate">{p.type}</span>
                              </span>

                              {canManage && (
                                <div
                                  className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-0.5"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <button
                                    type="button"
                                    onClick={(e) => handleStartEditCard(p, e)}
                                    className="p-1 rounded text-[#6B7280] hover:text-[#2563EB] hover:bg-[#F3F4F6] transition-colors cursor-pointer"
                                    title="Edit"
                                  >
                                    <FontAwesomeIcon icon={faPenToSquare} className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => handleDelete(p.id, e)}
                                    className="p-1 rounded text-rose-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                                    title="Delete"
                                  >
                                    <FontAwesomeIcon icon={faTrash} className="w-3 h-3" />
                                  </button>
                                </div>
                              )}
                            </div>

                            {/* Card Title */}
                            <div className="text-[13.5px] font-bold text-[#111827] group-hover:text-[#2563EB] transition-colors leading-snug">
                              {p.title}
                            </div>

                            {/* Card Description */}
                            {p.description && (
                              <p className="text-xs text-[#4B5563] line-clamp-2 leading-relaxed">
                                {p.description}
                              </p>
                            )}

                            {/* Card Date */}
                            {p.dueDate && (
                              <div className="pt-1 flex items-center gap-1.5 text-[11px] text-[#6B7280] font-sans">
                                <FontAwesomeIcon icon={faCalendarDays} className="w-3 h-3 text-[#9CA3AF]" />
                                <span>{p.dueDate}</span>
                              </div>
                            )}
                          </div>
                        );
                      })}

                      {colProjects.length === 0 && (
                        <div className={`py-12 text-center text-xs text-[var(--text-muted)] italic rounded-xl border border-dashed transition-colors ${
                          isOverThisCol ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/5' : 'border-[var(--border-subtle)]'
                        }`}>
                          {isOverThisCol ? 'Drop deliverable here' : 'No deliverables in this stage.'}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <ConfirmationModal
        isOpen={!!projectToDelete}
        title="Delete Deliverable Card"
        message="Are you sure you want to delete this deliverable card? This action cannot be undone."
        confirmLabel="Delete"
        onConfirm={confirmDeleteProject}
        onClose={() => setProjectToDelete(null)}
      />
    </div>
  );
}
