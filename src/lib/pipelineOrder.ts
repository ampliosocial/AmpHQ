const companyKey = (name: string | null | undefined) => String(name || '').trim().toLowerCase();

/**
 * People tab order: follow the Company tab, so each company's people appear where that company does
 * and companies with people are easy to find. People whose company isn't listed go last.
 * Within a company, people keep their existing order.
 */
export function orderPeopleByCompany<P extends { company?: string | null }>(
  people: P[],
  companies: { company?: string | null }[]
): P[] {
  const position = new Map<string, number>();
  companies.forEach((c, i) => {
    const key = companyKey(c.company);
    if (key && !position.has(key)) position.set(key, i);
  });
  return people
    .map((p, i) => ({ p, i, pos: position.get(companyKey(p.company)) ?? Number.MAX_SAFE_INTEGER }))
    .sort((a, b) => a.pos - b.pos || a.i - b.i)
    .map((x) => x.p);
}
