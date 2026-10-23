import { Guest, LeadSet } from '@/types/crm';
import {
  POTENTIAL_OPTIONS,
  CLASSIFICATION_SELECT_OPTIONS,
  LEAD_STATUSES,
  EDITOR_LEAD_STATUSES,
  PIPELINE_TABS,
} from '@/lib/constants';

export interface PipelineExportResult {
  headers: string[];
  dataRows: (string | number)[][];
  baseName: string;
  count: number;
}

export interface BuildPipelineExportOptions {
  isYtSorting: boolean;
  isEditorView: boolean;
  exportTargets: Guest[];
  allGuests: Guest[];
  sets: LeadSet[];
  selectedSetId: string;
  activeSetName: string;
  potentialFilter: string;
  statusFilter: string;
  activeTab: string;
  currentUserName?: string;
}

export function buildPipelineExportData({
  isYtSorting,
  isEditorView,
  exportTargets,
  allGuests,
  sets,
  selectedSetId,
  activeSetName,
  potentialFilter,
  statusFilter,
  activeTab,
  currentUserName,
}: BuildPipelineExportOptions): PipelineExportResult {
  const hasAnyRawData =
    exportTargets.some((g) => g.raw_data && Object.keys(g.raw_data).length > 0) ||
    allGuests.some((g) => g.raw_data && Object.keys(g.raw_data).length > 0);

  // Collect all original headers from imported files (preserving exact order from exportTargets first)
  const rawHeaders: string[] = [];
  if (hasAnyRawData) {
    const orderedGuests = [...exportTargets, ...allGuests];
    orderedGuests.forEach((g) => {
      if (g.raw_data) {
        Object.keys(g.raw_data).forEach((k) => {
          if (!rawHeaders.includes(k)) {
            rawHeaders.push(k);
          }
        });
      }
    });
  }

  const activeSet = selectedSetId !== 'all' && selectedSetId !== 'unassigned'
    ? sets.find((s) => s.id === selectedSetId)
    : null;

  // 1. YouTube Sorting Pipeline Export
  if (isYtSorting) {
    // Specific columns requested to append at the end:
    // - Sub Count
    // - Total Vid
    // - Classification
    // - Potential
    // - Notes
    // - Mail Body
    const newYtColumns = ['Sub Count', 'Total Vid', 'Classification', 'Potential', 'Notes', 'Mail Body'];

    // Filter out duplicate column names from rawHeaders if they already match the appended columns
    const appendedColNamesLower = new Set(newYtColumns.map((c) => c.toLowerCase()));
    const existingRawWithoutCalculated = rawHeaders.filter(
      (h) => !appendedColNamesLower.has(h.toLowerCase().trim())
    );

    const ytHeaders = hasAnyRawData
      ? [...existingRawWithoutCalculated, ...newYtColumns]
      : ['Company', 'Website', 'YouTube', 'LinkedIn', ...newYtColumns];

    const ytDataRows = exportTargets.map((g) => {
      const potOption = POTENTIAL_OPTIONS.find((p) => p.value === (g.potential || 'unmapped'));
      const potLabel = potOption?.label || 'Unmapped';
      const ytClass = g.yt_classification;

      return ytHeaders.map((colHeader) => {
        // Appended Columns:
        if (colHeader === 'Sub Count') {
          if (ytClass?.subscribers !== undefined && ytClass?.subscribers !== null) {
            return ytClass.subscribers;
          }
          return '';
        }

        if (colHeader === 'Total Vid') {
          const longCount = ytClass?.longVideoCount ?? ytClass?.longCount;
          const shortCount = ytClass?.shortVideoCount ?? ytClass?.shortCount;
          const totalVids = ytClass?.videoCount ?? ytClass?.totalVideos;

          if (longCount !== undefined || shortCount !== undefined) {
            const l = longCount ?? 0;
            const s = shortCount ?? 0;
            return `${l}L • ${s}S`;
          }
          if (totalVids !== undefined && totalVids !== null && totalVids > 0) {
            return totalVids;
          }
          return '';
        }

        if (colHeader === 'Classification') {
          if (!ytClass?.tier) return 'Unclassified';
          const classOption = CLASSIFICATION_SELECT_OPTIONS.find((c) => c.value === ytClass.tier);
          return classOption?.label || `Tier ${ytClass.tier}`;
        }

        if (colHeader === 'Potential') {
          return potLabel;
        }

        if (colHeader === 'Notes') {
          return g.notes || '';
        }

        if (colHeader === 'Mail Body') {
          return g.mail_body || '';
        }

        // Original imported raw_data columns
        if (g.raw_data && g.raw_data[colHeader] !== undefined) {
          return g.raw_data[colHeader];
        }

        // Fallbacks for standard fields if not in raw_data
        const lowerHeader = colHeader.toLowerCase();
        if (lowerHeader.includes('company') || lowerHeader.includes('channel')) return g.company || g.name || '';
        if (lowerHeader.includes('website') || lowerHeader.includes('domain')) return g.website || '';
        if (lowerHeader.includes('youtube') || lowerHeader.includes('yt')) return g.youtube || '';
        if (lowerHeader.includes('linkedin')) return g.linkedin || '';
        if (lowerHeader.includes('mail body') || lowerHeader.includes('mail_body')) return g.mail_body || '';
        if (lowerHeader.includes('note')) return g.notes || '';
        return '';
      });
    });

    const cleanSetName = activeSet?.set_name ? activeSet.set_name.replace(/\s+/g, '') : 'AllSet';
    const rawCreatorName = currentUserName || activeSet?.creator_name || sets.find((s) => s.creator_name)?.creator_name || 'User';
    const cleanCreatorName = rawCreatorName.replace(/\s+/g, '') || 'User';

    let cleanStatus = 'Masterlist';
    if (potentialFilter !== 'all') {
      const option = POTENTIAL_OPTIONS.find((p) => p.value === potentialFilter);
      const label = option?.label || potentialFilter;
      cleanStatus = label.replace(/\s+/g, '');
    }

    const rowCount = exportTargets.length;
    const baseName = `${cleanSetName}_${cleanCreatorName}_${cleanStatus}_${rowCount}`;

    return { headers: ytHeaders, dataRows: ytDataRows, baseName, count: rowCount };
  }

  // 2. Lead Pipeline & Editor Pipeline Export
  // New CRM columns to append at the end of the imported table
  const newLeadColumns = isEditorView
    ? [
        'Assigned Editor',
        'Edit Status',
        'Drive / Deliverable Link',
        'Notes',
      ]
    : [
        'ICP Tier',
        'Strategy',
        'Mail Status',
        'LinkedIn Status',
        'Email Touches (Count)',
        'LinkedIn Touches (Count)',
        'Notes',
      ];

  // Exclude duplicate names if raw already has exact matching CRM column names
  const existingRawWithoutCRM = rawHeaders.filter(
    (h) => !newLeadColumns.some((nc) => nc.toLowerCase() === h.toLowerCase().trim())
  );

  const headers = hasAnyRawData
    ? [...existingRawWithoutCRM, ...newLeadColumns]
    : [
        'Set Name',
        'Name',
        'Company',
        'Designation',
        'Email',
        'Website',
        'YouTube',
        'LinkedIn',
        ...newLeadColumns,
      ];

  const dataRows = exportTargets.map((g) => {
    const emailTouchCount = (g.touches || []).filter((t) => t && t.trim().length > 0).length;
    const linkedinTouchCount = (g.linkedin_touches || []).filter((t) => t && t.trim().length > 0).length;

    const currentStatusObj = (isEditorView ? EDITOR_LEAD_STATUSES : LEAD_STATUSES).find((s) => s.value === g.status);
    const statusLabel = currentStatusObj?.label || g.status || 'New';

    const currentLiStatusObj = LEAD_STATUSES.find((s) => s.value === g.linkedin_status);
    const liStatusLabel = currentLiStatusObj?.label || g.linkedin_status || 'New';

    return headers.map((colHeader) => {
      // Appended CRM Columns
      if (colHeader === 'Assigned Editor') return g.assigned_name || 'Unassigned';
      if (colHeader === 'Edit Status') return statusLabel;
      if (colHeader === 'Drive / Deliverable Link') return g.episode_link || '';
      if (colHeader === 'ICP Tier') return g.icp_tier || 'unmapped';
      if (colHeader === 'Strategy') return g.outreach_channel || 'unmapped';
      if (colHeader === 'Mail Status') return statusLabel;
      if (colHeader === 'LinkedIn Status') return liStatusLabel;
      if (colHeader === 'Email Touches (Count)') return emailTouchCount.toString();
      if (colHeader === 'LinkedIn Touches (Count)') return linkedinTouchCount.toString();
      if (colHeader === 'Notes') return g.notes || '';

      // Original imported raw_data columns
      if (g.raw_data && g.raw_data[colHeader] !== undefined) {
        return g.raw_data[colHeader];
      }

      // Fallbacks if not in raw_data
      const lower = colHeader.toLowerCase();
      if (lower.includes('set') && (lower.includes('name') || lower.includes('number'))) return g.set_name || '';
      if (lower.includes('name') || lower.includes('client') || lower.includes('guest')) return g.name || '';
      if (lower.includes('company') || lower.includes('channel')) return g.company || '';
      if (lower.includes('role') || lower.includes('designation') || lower.includes('title')) return g.role || '';
      if (lower.includes('email') || lower.includes('mail')) return g.email || '';
      if (lower.includes('website') || lower.includes('domain')) return g.website || '';
      if (lower.includes('youtube') || lower.includes('yt')) return g.youtube || '';
      if (lower.includes('linkedin')) return g.linkedin || '';
      return '';
    });
  });

  const cleanSetName = activeSet?.set_name
    ? activeSet.set_name.replace(/\s+/g, '')
    : activeSetName && activeSetName !== 'All Sets' && activeSetName !== 'Unassigned Leads'
      ? activeSetName.replace(/\s+/g, '')
      : 'AllSet';
  const rawCreatorName = currentUserName || activeSet?.creator_name || sets.find((s) => s.creator_name)?.creator_name || 'User';
  const cleanCreatorName = rawCreatorName.replace(/\s+/g, '') || 'User';

  let cleanStatus = 'Masterlist';
  if (statusFilter !== 'all') {
    const allStatuses = [...LEAD_STATUSES, ...EDITOR_LEAD_STATUSES];
    const match = allStatuses.find((s) => s.value === statusFilter);
    const label = match?.label || statusFilter;
    cleanStatus = label.replace(/\s+/g, '');
  } else if (activeTab !== 'all' && !isEditorView) {
    const tabMatch = PIPELINE_TABS.find((t) => t.value === activeTab);
    if (tabMatch && tabMatch.value !== 'all') {
      cleanStatus = tabMatch.label.replace(/\s+/g, '');
    }
  }

  const rowCount = exportTargets.length;
  const baseName = `${cleanSetName}_${cleanCreatorName}_${cleanStatus}_${rowCount}`;

  return { headers, dataRows, baseName, count: rowCount };
}

export async function exportToExcelFile(headers: string[], dataRows: (string | number)[][], baseName: string) {
  const writeXlsxFile = (await import('write-excel-file/browser')).default;

  const headerRow = headers.map((header) => ({
    value: header,
    fontWeight: 'bold' as const,
  }));

  const contentRows = dataRows.map((row) =>
    row.map((cell) => ({
      value: cell === null || cell === undefined ? '' : typeof cell === 'number' ? cell : String(cell),
    }))
  );

  const fileOutput = writeXlsxFile([headerRow, ...contentRows], { sheet: 'Leads' });
  await fileOutput.toFile(`${baseName}.xlsx`);
}

export function exportToCSVFile(headers: string[], dataRows: (string | number)[][], baseName: string) {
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
  URL.revokeObjectURL(url);
}
