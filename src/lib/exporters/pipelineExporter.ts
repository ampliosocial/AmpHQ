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
  subTab?: 'company' | 'people' | string;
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
  subTab,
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
    const newYtColumns = ['Sub Count', 'Total Vid', 'Classification', 'Potential', 'Notes'];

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

  // 2. Outreach Lead Pipeline - People Tab Export
  // When exporting from the current People tab on the lead pipeline page,
  // export ONLY what is previewed in the table on the page:
  // Company, Company YouTube, Company LinkedIn, Company Website, Person's Name, Designation, LinkedIn, Email, Subject 1, Subject 2, Subject 3, Email 1, Email 2, Email 3, Email 4, Email 5
  if (!isYtSorting && !isEditorView && subTab === 'people') {
    const peopleHeaders = [
      'Company',
      'Company YouTube',
      'Company LinkedIn',
      'Company Website',
      "Person's Name",
      'Designation',
      'LinkedIn',
      'Email',
      'Subject 1',
      'Subject 2',
      'Subject 3',
      'Email 1',
      'Email 2',
      'Email 3',
      'Email 4',
      'Email 5',
    ];

    // Precompute company lookup for company socials matching PeopleTableRow logic
    const pool = allGuests.length > 0 ? allGuests : exportTargets;
    const companyLookup = new Map<string, { yt: string; li: string; web: string }>();
    pool.forEach((g) => {
      const coKey = (g.company && g.company.trim()) ? g.company.trim().toLowerCase() : '';
      if (!coKey) return;
      const existing = companyLookup.get(coKey) || { yt: '', li: '', web: '' };

      const yt =
        existing.yt ||
        g.youtube ||
        g.raw_data?.['YT Link'] ||
        g.raw_data?.['yt link'] ||
        '';
      const li =
        existing.li ||
        g.raw_data?.company_linkedin ||
        g.linkedin ||
        '';
      const web =
        existing.web ||
        g.website ||
        g.raw_data?.company_website ||
        '';

      companyLookup.set(coKey, { yt, li, web });
    });

    const peopleDataRows = exportTargets.map((g) => {
      const coKey = (g.company && g.company.trim()) ? g.company.trim().toLowerCase() : '';
      const compSocials = coKey ? companyLookup.get(coKey) : undefined;

      const isPersonName = Boolean(
        g.name &&
        g.name.trim() &&
        (!g.company || g.name.trim().toLowerCase() !== g.company.trim().toLowerCase())
      );
      const displayName = isPersonName ? g.name.trim() : (g.name || '');

      const subject1 =
        g.raw_data?.['Subject 1'] ??
        g.raw_data?.['subject_1'] ??
        g.raw_data?.['Mail Subject'] ??
        g.raw_data?.['mail_subject'] ??
        g.raw_data?.['Subject'] ??
        g.raw_data?.['subject'] ??
        '';

      const subject2 =
        g.raw_data?.['Subject 2'] ??
        g.raw_data?.['subject_2'] ??
        '';

      const subject3 =
        g.raw_data?.['Subject 3'] ??
        g.raw_data?.['subject_3'] ??
        '';

      const email1 =
        g.raw_data?.['Email 1'] ??
        g.raw_data?.['email_1'] ??
        g.raw_data?.['Mail Outreach'] ??
        g.raw_data?.['mail_outreach'] ??
        g.mail_body ??
        '';

      const email2 =
        g.raw_data?.['Email 2'] ??
        g.raw_data?.['email_2'] ??
        g.raw_data?.['Mail Follow Up-1'] ??
        g.raw_data?.['mail_follow_up_1'] ??
        '';

      const email3 =
        g.raw_data?.['Email 3'] ??
        g.raw_data?.['email_3'] ??
        g.raw_data?.['Mail Follow Up-2'] ??
        g.raw_data?.['mail_follow_up_2'] ??
        '';

      const email4 =
        g.raw_data?.['Email 4'] ??
        g.raw_data?.['email_4'] ??
        '';

      const email5 =
        g.raw_data?.['Email 5'] ??
        g.raw_data?.['email_5'] ??
        '';

      return [
        g.company || '',
        compSocials?.yt || '',
        compSocials?.li || '',
        compSocials?.web || '',
        displayName,
        g.role || '',
        g.linkedin || '',
        g.email || '',
        subject1,
        subject2,
        subject3,
        email1,
        email2,
        email3,
        email4,
        email5,
      ];
    });

    const cleanSetName = activeSet?.set_name
      ? activeSet.set_name.replace(/\s+/g, '')
      : activeSetName && activeSetName !== 'All Sets' && activeSetName !== 'Unassigned Leads'
        ? activeSetName.replace(/\s+/g, '')
        : 'AllSet';
    const rawCreatorName = currentUserName || activeSet?.creator_name || sets.find((s) => s.creator_name)?.creator_name || 'User';
    const cleanCreatorName = rawCreatorName.replace(/\s+/g, '') || 'User';
    const rowCount = exportTargets.length;
    const baseName = `${cleanSetName}_${cleanCreatorName}_People_${rowCount}`;

    return { headers: peopleHeaders, dataRows: peopleDataRows, baseName, count: rowCount };
  }

  // 3. Lead Pipeline (Company Tab) & Editor Pipeline Export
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
