import { Guest } from '@/types/crm';
import { isUnavailableText, sanitizeUrlValue } from '@/lib/constants';

export interface ParsedImportResult {
  leads: Partial<Guest>[];
  totalRows: number;
}

/**
 * Standard RFC 4180 compliant CSV parser that supports:
 * - Commas inside double quotes
 * - Escaped double quotes ("")
 * - Multiline text within quoted fields
 * - Windows (\r\n) and Unix (\n) line endings
 * - UTF-8 Byte Order Mark (BOM) stripping
 */
export function parseCsvText(text: string): string[][] {
  const cleanText = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let insideQuotes = false;
  let i = 0;
  const len = cleanText.length;

  while (i < len) {
    const char = cleanText[i];

    if (char === '"') {
      if (insideQuotes && cleanText[i + 1] === '"') {
        // Escaped quote
        currentCell += '"';
        i += 2;
        continue;
      }
      insideQuotes = !insideQuotes;
      i++;
      continue;
    }

    if (!insideQuotes) {
      if (char === ',') {
        currentRow.push(currentCell.trim());
        currentCell = '';
        i++;
        continue;
      }
      if (char === '\r') {
        if (cleanText[i + 1] === '\n') {
          i++;
        }
        currentRow.push(currentCell.trim());
        rows.push(currentRow);
        currentRow = [];
        currentCell = '';
        i++;
        continue;
      }
      if (char === '\n') {
        currentRow.push(currentCell.trim());
        rows.push(currentRow);
        currentRow = [];
        currentCell = '';
        i++;
        continue;
      }
    }

    currentCell += char;
    i++;
  }

  // Push last cell & row if remaining
  if (currentCell.length > 0 || currentRow.length > 0) {
    currentRow.push(currentCell.trim());
    rows.push(currentRow);
  }

  return rows.filter((row) => row.some((cell) => cell.length > 0));
}

export interface ParseLeadFileOptions {
  pipelineType?: 'lead' | 'yt_sorting' | 'client_lead';
  isPocImport?: boolean;
}

export async function parseLeadFile(
  file: File,
  pipelineTypeOrOptions: 'lead' | 'yt_sorting' | 'client_lead' | ParseLeadFileOptions = 'lead'
): Promise<ParsedImportResult> {
  const options: ParseLeadFileOptions =
    typeof pipelineTypeOrOptions === 'string'
      ? { pipelineType: pipelineTypeOrOptions, isPocImport: false }
      : { pipelineType: 'lead', isPocImport: false, ...pipelineTypeOrOptions };

  const pipelineType = options.pipelineType || 'lead';
  const isPocImport = Boolean(options.isPocImport);

  let parsedRows: (string | number)[][] = [];

  const fileName = file.name.toLowerCase();
  const isCsv = fileName.endsWith('.csv') || file.type === 'text/csv' || file.type === 'application/csv';

  if (isCsv) {
    try {
      const text = await file.text();
      parsedRows = parseCsvText(text);
    } catch (csvErr) {
      console.warn('Failed to parse as text CSV, falling back to readSheet:', csvErr);
    }
  }

  // If not CSV or if CSV parsing yielded 0 rows, use Excel readSheet
  if (parsedRows.length === 0) {
    try {
      const { readSheet } = await import('read-excel-file/browser');
      const rawRows = await readSheet(file);
      parsedRows = (rawRows || []).map((row) =>
        row.map((cell) => {
          if (cell === null || cell === undefined) return '';
          if (typeof cell === 'number') return cell;
          return String(cell);
        })
      );
    } catch (excelErr) {
      // If readSheet failed and we haven't tried text CSV parsing, try text parsing now
      if (!isCsv) {
        try {
          const text = await file.text();
          parsedRows = parseCsvText(text);
        } catch {
          throw excelErr;
        }
      } else {
        throw excelErr;
      }
    }
  }

  if (!parsedRows || parsedRows.length === 0) {
    return { leads: [], totalRows: 0 };
  }

  // Detect header row
  const firstRow = parsedRows[0] || [];
  const hasHeader = firstRow.some((cell) => {
    const val = String(cell).toLowerCase().trim();
    return (
      val.includes('name') ||
      val.includes('company') ||
      val.includes('email') ||
      val.includes('youtube') ||
      val.includes('linkedin') ||
      val.includes('website') ||
      val.includes('creator') ||
      val.includes('channel') ||
      val.includes('role') ||
      val.includes('title') ||
      val.includes('designation') ||
      val.includes('position') ||
      val.includes('job')
    );
  });

  const headerRow = hasHeader ? firstRow.map((c) => String(c).toLowerCase().trim()) : [];
  const dataRows = hasHeader ? parsedRows.slice(1) : parsedRows;

  // Header mapping heuristics
  const colMap = {
    // Distinguish individual person name from company_name
    name: headerRow.findIndex(
      (h) =>
        h === 'name' ||
        h === 'full name' ||
        h === 'lead name' ||
        h === 'contact name' ||
        h === 'creator' ||
        h === 'guest' ||
        h === 'first name' ||
        h === 'lead_name'
    ),
    company: headerRow.findIndex(
      (h) =>
        h === 'company' ||
        h === 'company_name' ||
        h === 'company name' ||
        h === 'organization' ||
        h === 'brand' ||
        h.includes('company') ||
        h.includes('channel') ||
        h.includes('brand') ||
        h.includes('podcast')
    ),
    company_name_exact: headerRow.findIndex(
      (h) => h === 'company_name' || h === 'company name' || h === 'company'
    ),
    company_industry: headerRow.findIndex(
      (h) =>
        h === 'company_industry' ||
        h === 'industry' ||
        h.includes('industry') ||
        h.includes('niche')
    ),
    email: headerRow.findIndex(
      (h) =>
        h === 'email' ||
        h === 'lead_email' ||
        h === 'work_email' ||
        h === 'contact_email' ||
        h.includes('email') ||
        h.includes('mail')
    ),
    // Person LinkedIn vs Company LinkedIn
    linkedin: headerRow.findIndex(
      (h) =>
        h === 'linkedin' ||
        h === 'lead_linkedin' ||
        h === 'person_linkedin' ||
        h === 'linkedin_url' ||
        h === 'profile_url' ||
        h === 'company_linkedin' ||
        h.includes('linkedin') ||
        h === 'li'
    ),
    company_linkedin: headerRow.findIndex(
      (h) => h === 'company_linkedin' || h.includes('company_linkedin')
    ),
    person_linkedin: headerRow.findIndex(
      (h) =>
        h === 'linkedin' ||
        h === 'lead_linkedin' ||
        h === 'person_linkedin' ||
        h === 'profile_url'
    ),
    website: headerRow.findIndex(
      (h) =>
        h === 'company_website' ||
        h === 'company_domain' ||
        h === 'website' ||
        h === 'domain' ||
        h.includes('website') ||
        h.includes('domain') ||
        h.includes('site') ||
        h.includes('url')
    ),
    youtube: headerRow.findIndex(
      (h) =>
        h === 'yt link' ||
        h === 'youtube' ||
        h === 'youtube link' ||
        h === 'channel link' ||
        h === 'yt' ||
        h.includes('youtube') ||
        h.includes('channel link') ||
        h.includes('yt link')
    ),
    role: headerRow.findIndex(
      (h) =>
        h === 'lead_job_title' ||
        h === 'lead job title' ||
        h === 'lead_title' ||
        h === 'lead title' ||
        h === 'lead_job' ||
        h === 'job_title' ||
        h === 'job title' ||
        h === 'role' ||
        h === 'designation' ||
        h === 'lead_designation' ||
        h === 'lead designation' ||
        h === 'position' ||
        h === 'title' ||
        (h.includes('job') && h.includes('title')) ||
        (h.includes('lead') && (h.includes('title') || h.includes('job') || h.includes('designation') || h.includes('role'))) ||
        h.includes('designation') ||
        h.includes('position') ||
        h.includes('job_title') ||
        h.includes('role')
    ),
    episode: headerRow.findIndex((h) => h.includes('episode title') || h.includes('episode name') || h === 'episode'),
    episode_link: headerRow.findIndex((h) => h.includes('episode link') || h.includes('episode url')),
    confidence: headerRow.findIndex((h) => h.includes('confidence')),
    icp_tier: headerRow.findIndex((h) => h.includes('icp') || h.includes('tier')),
    outreach_channel: headerRow.findIndex((h) => h.includes('outreach') || h.includes('strategy') || h.includes('channel type')),
    notes: headerRow.findIndex((h) => h === 'notes' || h === 'note' || (h.includes('note') && !h.includes('mail')) || h.includes('comment') || h.includes('description')),
    mail_body: headerRow.findIndex((h) => h === 'mail body' || h === 'mail_body' || h.includes('mail body') || h.includes('email body') || h === 'body'),
  };

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const isLikelyEmail = (val: string) => emailRegex.test(val);
  const isLikelyLinkedIn = (val: string) => val.toLowerCase().includes('linkedin.com/') || val.toLowerCase().includes('linkedin.com/in/');
  const isLikelyYouTube = (val: string) => val.toLowerCase().includes('youtube.com/') || val.toLowerCase().includes('youtu.be/');

  const originalHeaderRow = hasHeader ? parsedRows[0] : [];
  const parsedLeads: Partial<Guest>[] = [];

  dataRows.forEach((r) => {
    // Preserve original raw_data key-value mapping
    const rowRawData: Record<string, string> = {};
    r.forEach((cellVal, cIdx) => {
      const headerName = originalHeaderRow[cIdx] ? String(originalHeaderRow[cIdx]).trim() : `Column ${cIdx + 1}`;
      rowRawData[headerName] = String(cellVal ?? '');
    });

    let name = (colMap.name !== -1 ? r[colMap.name] : '') || '';
    let company = (colMap.company !== -1 ? r[colMap.company] : '') || '';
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
    let mail_body = (colMap.mail_body !== -1 ? r[colMap.mail_body] : '') || '';

    // If company file has company_linkedin and person_linkedin
    if (colMap.company_linkedin !== -1 && !linkedin) {
      linkedin = r[colMap.company_linkedin] || '';
    }

    const potentialColIdx = headerRow.findIndex((h) => h === 'potential' || h.includes('potential'));
    const potentialRaw = potentialColIdx !== -1 ? String(r[potentialColIdx] || '').trim().toLowerCase() : 'unmapped';
    let potential: 'unmapped' | 'good' | 'special_case' | 'bad' = 'unmapped';
    if (potentialRaw === 'good') potential = 'good';
    else if (potentialRaw === 'bad') potential = 'bad';
    else if (potentialRaw === 'special_case' || potentialRaw === 'special case') potential = 'special_case';

    // YouTube Sorting pipeline
    if (pipelineType === 'yt_sorting') {
      if (!company && name) company = name;
      if (!name && company) name = company;
      if (!name) name = 'Lead';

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
        potential: potential,
        notes: String(notes).trim(),
        mail_body: String(mail_body).trim(),
        touches: [],
        raw_data: rowRawData,
      });
      return;
    }

    // Lead / Outreach pipeline:
    // Company name should NEVER be copied into the person name field.
    // Name is exclusively for actual people.
    if (!isPocImport) {
      // Standard import (from Toolbar / Set creation / Company file):
      // This is for company sets. NEVER create POC/people records from company files!
      // If the file does not have an explicit person name column (colMap.name === -1),
      // all rows are strictly company master records (name: '', role: '', email: '').
      if (colMap.name === -1) {
        name = '';
        role = '';
        email = '';
      }
    } else {
      // "Add POCs" import mode:
      // Strictly dedicated to adding people/POCs linked to companies.
      // Must have a real person name or email. If no person name, skip or don't treat as company row.
      if (!name && email) {
        // e.g. first part of email if no name
        name = String(email).split('@')[0];
      }
    }

    if (!name && !company && r[0]) {
      if (isPocImport) {
        name = r[0];
      } else {
        company = r[0];
      }
    }

    if (!email || !linkedin || !website || !youtube) {
      r.forEach((rawCell, cIdx) => {
        const cell = String(rawCell || '').trim();
        if (!cell || isUnavailableText(cell)) return;

        // In company mode, do NOT scrape random cells as person emails
        if (!email && isLikelyEmail(cell) && isPocImport) {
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
          if (cIdx === 5 && !email && isPocImport) email = cell;
          if (cIdx === 6 && !episode) episode = cell;
          if (cIdx === 7 && !episode_link) episode_link = cell;
          if (cIdx === 8 && !confidence) confidence = cell;
          if (cIdx === 9 && !icp_tier) icp_tier = cell;
          if (cIdx === 10 && !outreach_channel) outreach_channel = cell;
          if (cIdx === 11 && !role && isPocImport) role = cell;
          if ((cIdx === 12 || cIdx === 15) && !notes) notes = cell;
        }
      });
    }

    // Double check: In standard non-POC import, ensure company name isn't used as person name,
    // and if there is no explicit person name column, person name and person role remain empty.
    let trimmedName = isUnavailableText(name) ? '' : String(name || '').trim();
    const trimmedCompany = isUnavailableText(company) ? '' : String(company || '').trim();

    if (!isPocImport && colMap.name === -1) {
      trimmedName = '';
      role = '';
      email = '';
    }

    // In non-POC import, if trimmedName matches trimmedCompany, clear trimmedName
    if (!isPocImport && trimmedName.toLowerCase() === trimmedCompany.toLowerCase()) {
      trimmedName = '';
    }

    if (!trimmedName && !trimmedCompany) return;

    parsedLeads.push({
      name: trimmedName,
      company: trimmedCompany,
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
      potential: potential,
      notes: String(notes).trim(),
      touches: [],
      raw_data: rowRawData,
    });
  });

  return { leads: parsedLeads, totalRows: parsedLeads.length };
}
