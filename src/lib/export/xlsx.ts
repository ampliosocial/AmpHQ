/** Loads the Excel writer ahead of time (call when a page with an Export button opens), so the first export is quick. */
export function preloadXlsx() {
  void import('write-excel-file/browser');
}

/** Download rows as an Excel file in the browser (bold yellow header row, frozen). */
export async function downloadXlsx(fileBase: string, sheet: string, headings: string[], rows: (string | number | null | undefined)[][], widths?: number[]) {
  const writeXlsxFile = (await import('write-excel-file/browser')).default;
  const head = headings.map((h) => ({ value: h, fontWeight: 'bold' as const, backgroundColor: '#FFEB3B' }));
  const body = rows.map((r) => r.map((v) => (typeof v === 'number' ? { value: v, type: Number } : { value: String(v ?? ''), type: String })));
  const safe = (fileBase || 'export').replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'export';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await writeXlsxFile([head, ...body] as any, { sheet, columns: (widths || headings.map(() => 24)).map((width) => ({ width })), stickyRowsCount: 1 }).toFile(`${safe}.xlsx`);
}
