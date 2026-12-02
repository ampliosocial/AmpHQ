import { RADAR_EXPORT_HEADINGS } from './parse';
import type { RadarChannel, RadarExtra } from './shared';

/** Column widths in characters, as in Feelz Bot's Radar export. */
const WIDTHS = [5, 30, 26, 13, 40, 6, 7, 13, 9, 12, 12, 12, 10, 9, 11, 16, 14, 13, 40, 40, 32, 36, 30, 50, 36, 60, 24, 13];
const WRAP = new Set(['Channel name', 'Company (from website)', 'Latest video', 'Why it fits', 'Watch out', 'About the channel', 'Found by search']);
const KIND_LABEL: Record<string, string> = { company: 'Company', creator: 'Creator', professional: 'professional', unclear: 'unclear' };

type Row = RadarChannel & { extra: RadarExtra };

function values(c: Row, i: number): (string | number | null)[] {
  const e = c.extra || {};
  return [
    i + 1, c.name, c.company, KIND_LABEL[c.kind] || c.kind, c.url, c.tier, c.score, c.format, c.country, c.subscribers,
    c.total_videos, c.long_n, c.shorts_n, e.shorts_share || '', c.median_minutes, c.rhythm, c.last_upload,
    e.last_upload_date || '', e.latest_title || '', e.latest_url || '', c.website, c.linkedin, c.email, e.why_it_fits || '',
    e.watch_out || '', e.about || '', e.found_by || '', e.first_found || '',
  ];
}

/** The same Excel Feelz Bot exports: yellow bold heading row frozen at the top, sized columns, long text wrapped. */
export async function downloadRadarXlsx(rows: Row[], listName: string) {
  const writeXlsxFile = (await import('write-excel-file/browser')).default;
  const head = RADAR_EXPORT_HEADINGS.map((h) => ({ value: h, fontWeight: 'bold' as const, backgroundColor: '#FFEB3B' }));
  const body = rows.map((c, i) =>
    values(c, i).map((v, col) =>
      typeof v === 'number'
        ? { value: v, type: Number }
        : { value: v == null ? '' : String(v), type: String, wrap: WRAP.has(RADAR_EXPORT_HEADINGS[col]) }
    )
  );
  const day = new Date().toISOString().slice(0, 10);
  const safe = listName.replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').toLowerCase();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await writeXlsxFile([head, ...body] as any, {
    sheet: listName.slice(0, 31),
    columns: WIDTHS.map((width) => ({ width })),
    stickyRowsCount: 1,
  }).toFile(`youtube-radar-${safe}-${day}.xlsx`);
}
