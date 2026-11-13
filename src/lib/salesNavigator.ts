/**
 * Sales Navigator search links for a company: no scraping, just a link that
 * opens Sales Navigator (in your own LinkedIn login) already filtered to the
 * people who decide. Needs a Sales Navigator seat on that LinkedIn account.
 */

// Sales Navigator's seniority filter ids
const DECISION_MAKERS = [
  { id: 320, text: 'Owner / Partner' },
  { id: 310, text: 'CXO' },
  { id: 300, text: 'Vice President' },
];

/** Sales Navigator escapes these inside its query values. */
function svalue(text: string): string {
  return encodeURIComponent(text.trim()).replace(/[(),:]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
}

/**
 * People search at this company, limited to owners, partners, CXOs and VPs.
 * Returns '' when there is no company name.
 */
export function salesNavigatorPeopleUrl(companyName: string | null | undefined): string {
  const name = String(companyName || '').replace(/\s+/g, ' ').trim();
  if (!name) return '';
  const seniority = DECISION_MAKERS.map(
    (s) => `(id:${s.id},text:${svalue(s.text)},selectionType:INCLUDED)`
  ).join(',');
  const query =
    `(filters:List(` +
    `(type:CURRENT_COMPANY,values:List((text:${svalue(name)},selectionType:INCLUDED))),` +
    `(type:SENIORITY_LEVEL,values:List(${seniority}))))`;
  return `https://www.linkedin.com/sales/search/people?query=${encodeURIComponent(query)}`;
}
