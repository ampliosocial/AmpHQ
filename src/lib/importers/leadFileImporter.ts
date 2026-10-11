import { Guest } from '@/types/crm';
import { isUnavailableText, sanitizeUrlValue } from '@/lib/constants';

export interface ParsedImportResult {
  leads: Partial<Guest>[];
  totalRows: number;
}

export async function parseLeadFile(
  file: File,
  pipelineType: 'lead' | 'yt_sorting' = 'lead'
): Promise<ParsedImportResult> {
  const { readSheet } = await import('read-excel-file/browser');
  const rawRows = await readSheet(file);

  // Convert raw rows to 2D array of (string | number)
  const parsedRows: (string | number)[][] = (rawRows || []).map((row) =>
    row.map((cell) => {
      if (cell === null || cell === undefined) return '';
      if (typeof cell === 'number') return cell;
      return String(cell);
    })
  );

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
      val.includes('channel')
    );
  });

  const headerRow = hasHeader ? firstRow.map((c) => String(c).toLowerCase().trim()) : [];
  const dataRows = hasHeader ? parsedRows.slice(1) : parsedRows;

  // Header mapping heuristics
  const colMap = {
    name: headerRow.findIndex((h) => h === 'name' || h === 'creator' || h === 'full name' || h === 'contact name' || h === 'guest'),
    company: headerRow.findIndex((h) => h.includes('company') || h.includes('channel') || h.includes('brand') || h.includes('podcast')),
    email: headerRow.findIndex((h) => h.includes('email') || h.includes('mail')),
    linkedin: headerRow.findIndex((h) => h.includes('linkedin') || h === 'li'),
    website: headerRow.findIndex((h) => h.includes('website') || h.includes('domain') || h.includes('site') || h.includes('url')),
    youtube: headerRow.findIndex((h) => h.includes('youtube') || h === 'yt' || h.includes('channel link') || h.includes('yt link')),
    role: headerRow.findIndex((h) => h.includes('role') || h.includes('title') || h.includes('designation') || h.includes('position')),
    episode: headerRow.findIndex((h) => h.includes('episode title') || h.includes('episode name') || h === 'episode'),
    episode_link: headerRow.findIndex((h) => h.includes('episode link') || h.includes('episode url')),
    confidence: headerRow.findIndex((h) => h.includes('confidence')),
    icp_tier: headerRow.findIndex((h) => h.includes('icp') || h.includes('tier')),
    outreach_channel: headerRow.findIndex((h) => h.includes('outreach') || h.includes('strategy') || h.includes('channel type')),
    notes: headerRow.findIndex((h) => h.includes('note') || h.includes('comment') || h.includes('description')),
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
        notes: '',
        touches: [],
        raw_data: rowRawData,
      });
      return;
    }

    // Lead / Outreach pipeline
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

  return { leads: parsedLeads, totalRows: parsedLeads.length };
}
