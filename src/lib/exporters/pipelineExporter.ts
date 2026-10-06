import { Guest, LeadSet } from '@/types/crm';
import {
  POTENTIAL_OPTIONS,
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
  if (isYtSorting) {
    const candidateGuestsForHeaders = exportTargets.length > 0 ? exportTargets : allGuests;
    const hasAnyRawData = candidateGuestsForHeaders.some((g) => g.raw_data && Object.keys(g.raw_data).length > 0);

    let ytHeaders: string[] = [];
    let ytDataRows: (string | number)[][] = [];

    if (hasAnyRawData) {
      const rawKeys: string[] = [];
      allGuests.forEach((g) => {
        if (g.raw_data) {
          Object.keys(g.raw_data).forEach((k) => {
            if (!rawKeys.includes(k)) {
              rawKeys.push(k);
            }
          });
        }
      });

      const filteredRawKeys = rawKeys.filter((h) => !['potential', 'tier', 'verdict', 'score', 'reasons'].includes(h.toLowerCase()));
      const headersToExport = [...filteredRawKeys, 'AI Tier', 'AI Verdict', 'Podcast Score', 'Classification Reasons', 'Potential'];

      ytHeaders = headersToExport;
      ytDataRows = exportTargets.map((g) => {
        const potLabel = POTENTIAL_OPTIONS.find((p) => p.value === (g.potential || 'unmapped'))?.label || 'Unmapped';
        const ytClass = g.yt_classification;
        return headersToExport.map((colHeader) => {
          if (colHeader === 'Potential' || colHeader.toLowerCase() === 'potential') {
            return potLabel;
          }
          if (colHeader === 'AI Tier') return ytClass?.tier ? `Tier ${ytClass.tier}` : ytClass ? 'Other' : 'Unclassified';
          if (colHeader === 'AI Verdict') return ytClass?.verdict || '';
          if (colHeader === 'Podcast Score') return ytClass?.score !== undefined ? ytClass.score : '';
          if (colHeader === 'Classification Reasons') return ytClass?.reasons || '';

          if (g.raw_data && g.raw_data[colHeader] !== undefined) {
            return g.raw_data[colHeader];
          }
          const lowerHeader = colHeader.toLowerCase();
          if (lowerHeader.includes('company') || lowerHeader.includes('channel')) return g.company || g.name || '';
          if (lowerHeader.includes('website') || lowerHeader.includes('domain')) return g.website || '';
          if (lowerHeader.includes('youtube') || lowerHeader.includes('yt')) return g.youtube || '';
          if (lowerHeader.includes('linkedin')) return g.linkedin || '';
          if (lowerHeader.includes('note')) return g.notes || '';
          return '';
        });
      });
    } else {
      ytHeaders = ['Company', 'Website', 'YouTube', 'LinkedIn', 'AI Tier', 'AI Verdict', 'Podcast Score', 'Classification Reasons', 'Potential'];
      ytDataRows = exportTargets.map((g) => {
        const potLabel = POTENTIAL_OPTIONS.find((p) => p.value === (g.potential || 'unmapped'))?.label || 'Unmapped';
        const ytClass = g.yt_classification;
        return [
          g.company || g.name || '',
          g.website || '',
          g.youtube || '',
          g.linkedin || '',
          ytClass?.tier ? `Tier ${ytClass.tier}` : ytClass ? 'Other' : 'Unclassified',
          ytClass?.verdict || '',
          ytClass?.score !== undefined ? ytClass.score : '',
          ytClass?.reasons || '',
          potLabel,
        ];
      });
    }

    const activeSet = selectedSetId !== 'all' && selectedSetId !== 'unassigned'
      ? sets.find((s) => s.id === selectedSetId)
      : null;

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

  // Lead Pipeline / Editors Pipeline Export
  const candidateGuestsForHeaders = exportTargets.length > 0 ? exportTargets : allGuests;
  const hasAnyRawData = candidateGuestsForHeaders.some((g) => g.raw_data && Object.keys(g.raw_data).length > 0);

  let headers: string[] = [];
  let dataRows: (string | number)[][] = [];

  if (hasAnyRawData) {
    const rawKeys: string[] = [];
    allGuests.forEach((g) => {
      if (g.raw_data) {
        Object.keys(g.raw_data).forEach((k) => {
          if (!rawKeys.includes(k)) {
            rawKeys.push(k);
          }
        });
      }
    });

    headers = rawKeys;
    dataRows = exportTargets.map((g) => {
      return headers.map((colHeader) => {
        if (g.raw_data && g.raw_data[colHeader] !== undefined) {
          return g.raw_data[colHeader];
        }
        const lower = colHeader.toLowerCase();
        if (lower.includes('set') && (lower.includes('name') || lower.includes('number'))) return g.set_name || '';
        if (lower.includes('name') || lower.includes('client') || lower.includes('guest')) return g.name || '';
        if (lower.includes('company') || lower.includes('channel')) return g.company || '';
        if (lower.includes('role') || lower.includes('designation') || lower.includes('title')) return g.role || '';
        if (lower.includes('email') || lower.includes('mail')) return g.email || '';
        if (lower.includes('website') || lower.includes('domain')) return g.website || '';
        if (lower.includes('youtube') || lower.includes('yt')) return g.youtube || '';
        if (lower.includes('linkedin')) return g.linkedin || '';
        if (lower.includes('icp')) return g.icp_tier || '';
        if (lower.includes('strategy') || lower.includes('channel') || lower.includes('outreach')) return g.outreach_channel || '';
        if (lower.includes('status')) return g.status || 'new';
        if (lower.includes('note')) return g.notes || '';
        return '';
      });
    });
  } else {
    headers = [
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

    dataRows = exportTargets.map((g) => {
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
  }

  const activeSet = selectedSetId !== 'all' && selectedSetId !== 'unassigned'
    ? sets.find((s) => s.id === selectedSetId)
    : null;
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
  const XLSX = await import('xlsx');
  const worksheet = XLSX.utils.aoa_to_sheet([headers, ...dataRows]);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Leads');
  XLSX.writeFile(workbook, `${baseName}.xlsx`);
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
