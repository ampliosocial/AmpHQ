'use client';

import React, { useState, useMemo } from 'react';
import { ClientProject, ClientActiveProfile } from '@/types/portal';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faTableList,
  faColumns,
  faSearch,
  faListCheck,
} from '@fortawesome/free-solid-svg-icons';

interface ProjectsPageClientProps {
  initialProjects: ClientProject[];
  companyName?: string;
  clientProfile?: ClientActiveProfile;
}

type ProjectViewTab = 'table' | 'board';

export default function ProjectsPageClient({ initialProjects }: ProjectsPageClientProps) {
  const [projects] = useState<ClientProject[]>(initialProjects);

  const [activeTab, setActiveTab] = useState<ProjectViewTab>('board');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedProject, setSelectedProject] = useState<ClientProject | null>(projects[0] || null);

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

  // Kanban board groups
  const boardColumns: {
    status: ClientProject['status'];
    title: string;
    dot: string;
  }[] = [
    { status: 'In Production', title: 'In Production', dot: '#3b82f6' },
    { status: 'Review & Approval', title: 'Review & Approval', dot: '#eab308' },
    { status: 'Revision Requested', title: 'Revisions', dot: '#ef4444' },
    { status: 'Completed', title: 'Completed', dot: '#64ca75' },
  ];

  return (
    <div className="h-full flex flex-col space-y-3">
      {/* 1. Huly-Style SpaceHeader Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-end gap-3 pb-2.5 border-b border-[var(--border-subtle)]">
        {/* View Switcher, Filter, & SearchBar */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Search Input (Huly SearchInputAdvanced) */}
          <div className="relative flex items-center">
            <FontAwesomeIcon
              icon={faSearch}
              className="absolute left-2.5 w-3 h-3 text-[var(--text-muted)] pointer-events-none"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search deliverables & scope..."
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
      <div className="flex-1 flex flex-col min-h-[560px] rounded-xl border border-[var(--border-subtle)] overflow-hidden bg-[var(--bg-surface)] shadow-xs">
        {/* ===================== VIEW 1: TABLE LIST ===================== */}
        {activeTab === 'table' && (
          <div className="flex-1 flex flex-col min-h-0">
            <div className="overflow-x-auto flex-1">
              <table className="w-full text-left text-xs border-collapse">
                {/* Table Header (Huly Tracker style) */}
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
                  </tr>
                </thead>

                {/* Table Body Rows */}
                <tbody className="divide-y divide-[var(--border-subtle)] text-[var(--text-secondary)]">
                  {filteredProjects.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-xs text-[var(--text-muted)]">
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
                          {/* Identifier */}
                          <td className="py-3 px-4 font-mono text-[11px] text-[var(--text-muted)]">
                            {idx + 1}
                          </td>

                          {/* Title & Type */}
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

                          {/* Status Chip */}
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

                          {/* Current Milestone */}
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-primary)]">
                              <FontAwesomeIcon icon={faListCheck} className="w-3 h-3 text-[var(--color-primary)]" />
                              <span className="truncate">{proj.currentMilestone}</span>
                            </div>
                          </td>

                          {/* Progress Bar */}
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

                          {/* Assigned Editor */}
                          <td className="py-3 px-4 text-[11px] font-medium text-[var(--text-secondary)] truncate">
                            {proj.assignedEditor}
                          </td>

                          {/* Due Date */}
                          <td className="py-3 px-4 font-mono text-[11px] text-[var(--text-muted)]">
                            {proj.dueDate}
                          </td>

                          {/* Revision rounds */}
                          <td className="py-3 px-4 text-right font-mono text-[11px] font-semibold text-[var(--text-secondary)]">
                            {proj.revisionsCount}/{proj.totalRevisions}
                          </td>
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
                      Deliverables: {selectedProject.deliverables.map((d) => d.name).join(' • ')}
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
          <div className="flex-1 p-4 overflow-x-auto min-h-0 bg-[var(--bg-subtle)]/30">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 h-full min-w-[900px]">
              {boardColumns.map((col) => {
                const colProjects = filteredProjects.filter((p) => {
                  if (col.status === 'Revision Requested') {
                    return p.status === 'Revision Requested';
                  }
                  return p.status === col.status;
                });

                return (
                  <div
                    key={col.status}
                    className="flex flex-col rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 space-y-3"
                  >
                    {/* Column Header */}
                    <div className="flex items-center justify-between pb-2 border-b border-[var(--border-subtle)]">
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: col.dot }} />
                        <span className="text-xs font-bold text-[var(--text-primary)]">
                          {col.title}
                        </span>
                      </div>
                      <span className="text-[10px] font-mono font-bold px-1.5 py-0.2 rounded bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                        {colProjects.length}
                      </span>
                    </div>

                    {/* Column Cards Stream */}
                    <div className="flex-1 space-y-2.5 overflow-y-auto pr-0.5">
                      {colProjects.map((p) => (
                        <div
                          key={p.id}
                          onClick={() => setSelectedProject(p)}
                          className="p-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--color-primary)]/50 hover:shadow-xs transition-all cursor-pointer space-y-2.5 group"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--text-muted)] border border-[var(--border-subtle)]">
                              {p.type}
                            </span>
                            <span className="text-[10px] font-mono text-[var(--text-muted)]">
                              {p.dueDate}
                            </span>
                          </div>

                          <h5 className="font-bold text-xs text-[var(--text-primary)] group-hover:text-[var(--color-primary)] transition-colors leading-snug">
                            {p.title}
                          </h5>

                          <p className="text-[11px] text-[var(--text-secondary)] line-clamp-2">
                            {p.description}
                          </p>

                          {/* Progress bar in card */}
                          <div className="space-y-1 pt-1 border-t border-[var(--border-subtle)]">
                            <div className="flex justify-between text-[10px] text-[var(--text-muted)]">
                              <span>Milestone:</span>
                              <span className="font-semibold text-[var(--text-primary)] truncate max-w-[120px]">
                                {p.currentMilestone}
                              </span>
                            </div>
                            <div className="w-full bg-[var(--border-subtle)] h-1 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-[var(--color-primary)] rounded-full"
                                style={{ width: `${p.progress}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      ))}

                      {colProjects.length === 0 && (
                        <div className="py-10 text-center text-xs text-[var(--text-muted)] italic">
                          No deliverables in this stage.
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
    </div>
  );
}
