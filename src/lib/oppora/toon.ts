import { decode } from '@toon-format/toon';

/**
 * Oppora puts raw line breaks inside quoted values (long profile summaries), which standard TOON
 * forbids. Turn them into escaped `\n` so each table row stays on one line.
 */
function escapeNewlinesInQuotes(text: string): string {
  let out = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes && ch === '\\') {
      out += ch + (text[i + 1] ?? '');
      i++;
      continue;
    }
    if (ch === '"') inQuotes = !inQuotes;
    if (inQuotes && ch === '\r') continue;
    out += inQuotes && ch === '\n' ? '\\n' : ch;
  }
  return out;
}

/**
 * Decode an Oppora MCP reply. Two quirks of Oppora's TOON are fixed first:
 * - inline lists with brackets, e.g. `company_ids[2]: [1586376, 790864]`, which standard TOON reads as
 *   the strings "[1586376" and "790864]";
 * - line breaks inside quoted values.
 */
export function decodeOpporaToon(text: string): unknown {
  const normalised = escapeNewlinesInQuotes(text).replace(/^(\s*[^\s:][^:\n]*\[\d+\]):[ \t]*\[(.*)\][ \t]*$/gm, (_m, key: string, inner: string) => {
    const values = inner
      .split(',')
      .map((v) => v.trim())
      .filter((v) => v.length > 0);
    return `${key}: ${values.join(',')}`;
  });
  return decode(normalised);
}
