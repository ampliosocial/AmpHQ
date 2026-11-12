/** raw_data columns that hold a company's employee count or size band in imported CSVs. */
const SIZE_KEYS = [
  'company_size', // Oppora exports: "11-50"
  'Company Size',
  'company_employee_count',
  'employee_count',
  'Employee Count',
  'employees',
  'Employees',
  '# Employees',
  'headcount',
  'Headcount',
  'company_headcount',
];

/**
 * The company's employee size for the Lead Pipeline, from the imported CSV data:
 * a band like "11–50" or a count like "35", shown as Oppora (or the CSV) wrote it.
 */
export function formatCompanySize(raw: Record<string, string> | null | undefined): string | null {
  if (!raw) return null;
  for (const key of SIZE_KEYS) {
    const value = String(raw[key] ?? '').trim();
    if (!value || value === '—' || value === '-') continue;
    // "11-50" -> "11–50", "10001+" stays, "1,200" stays
    return value.replace(/^(\d[\d,]*)\s*-\s*(\d[\d,]*)$/, '$1–$2');
  }
  return null;
}
