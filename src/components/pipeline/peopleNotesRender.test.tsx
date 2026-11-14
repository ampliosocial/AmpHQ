import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import PeopleNotesCell, { type PersonSelection } from './PeopleNotesCell';
import PrimePocHeader from './PrimePocHeader';
import { CompanyTableRow, type CompanyGroup } from './rows/CompanyTableRow';
import { parsePeople } from '@/lib/peopleNotes';
import { founderKey } from '@/lib/founders';
import type { Guest } from '@/types/crm';

const PADDA_NOTES = `CHANNEL TYPE: Founder-led (physician-founder, single on-camera host)

WHAT'S GOOD
• Dr. Gurpreet Singh Padda, MD, MBA, MHP, founder of Padda Institute (pain medicine), is the host in every video
• Heavy, consistent output: 22 chapters of "The Pained Brain" series
• Gap: only 70 subs and most videos get 15-90 views, so distribution and packaging are weak, not output

MAIL ANGLE
• Address Dr. Padda directly as the founder; open on finishing 22 chapters in a month`;

const lead = { id: 'g1', agency_id: 'a', name: 'Padda Institute', company: 'Padda Institute' } as unknown as Guest;

function group(notes: string): CompanyGroup {
  return {
    companyKey: 'padda institute', companyName: 'Padda Institute', industry: 'Medical Practices', employees: '11–50', revenue: '',
    website: 'https://painmd.tv', youtube: '', linkedin: '', people: [], primaryLead: lead, pocName: '', icp_tier: '',
    outreach_channel: '', status: 'new', linkedin_status: 'new', touches: [], linkedin_touches: [], notes,
  };
}

const row = (notes: string, canManage = true, sel?: Set<string>) =>
  renderToStaticMarkup(
    <table>
      <tbody>
        <CompanyTableRow
          companyGroup={group(notes)}
          isSelected={false}
          canManageLeads={canManage}
          activeStatuses={[]}
          onSelectCompany={vi.fn()}
          onUpdateField={vi.fn()}
          onDeleteLead={vi.fn()}
          onEditNotes={vi.fn()}
          founderSel={sel}
          onToggleFounder={vi.fn()}
        />
      </tbody>
    </table>
  );

const selection = (checked: string[] = [], added: string[] = []): PersonSelection => ({
  isChecked: (p) => checked.includes(p.name),
  isAdded: (p) => added.includes(p.name),
  toggle: () => {},
});

describe('PeopleNotesCell', () => {
  it('shows name and designation in a light green box', () => {
    const html = renderToStaticMarkup(<PeopleNotesCell people={parsePeople('PEOPLE: Kison Patel – Founder')} hasNotes />);
    expect(html).toContain('Kison Patel');
    expect(html).toContain('– Founder');
    expect(html).toContain('rgba(22, 163, 74, 0.07)');
  });

  it('gives each person one tick in a fixed slot, a check mark when already added', () => {
    const html = renderToStaticMarkup(
      <PeopleNotesCell people={parsePeople('PEOPLE: Kison Patel – Founder; Jane Doe – CMO')} hasNotes selection={selection(['Kison Patel'], ['Jane Doe'])} />
    );
    expect(html).toContain('aria-label="Select Kison Patel"');
    expect(html).toMatch(/checked=""[^>]*aria-label="Select Kison Patel"|aria-label="Select Kison Patel"[^>]*checked=""/);
    expect(html).toContain('title="Email already in the People tab"'); // Jane Doe
    expect(html).not.toContain('aria-label="Select Jane Doe"');
    expect(html).not.toContain('Find email for'); // the per-person email icon is gone
  });

  it('shows a disabled box when no name is shown', () => {
    const html = renderToStaticMarkup(<PeopleNotesCell people={parsePeople('PEOPLE: Name not shown – Founder')} hasNotes selection={selection()} />);
    expect(html).toContain('aria-label="No name is shown"');
    expect(html).toContain('disabled=""');
  });

  it('shows names only, with no ticks, when no selection is given', () => {
    const html = renderToStaticMarkup(<PeopleNotesCell people={parsePeople('PEOPLE: Kison Patel – Founder')} hasNotes />);
    expect(html).not.toContain('<input');
  });

  it('shows two people and a View button when there are more', () => {
    const html = renderToStaticMarkup(
      <PeopleNotesCell people={parsePeople('PEOPLE: A One – Founder; B Two – Co-founder; C Three – CMO; D Four – COO')} hasNotes selection={selection()} />
    );
    expect(html).toContain('A One');
    expect(html).toContain('B Two');
    expect(html).not.toContain('C Three');
    expect(html).toContain('>View<');
    expect(html).toContain('Show all 4 people');
  });

  it('keeps the box a fixed width: long text is cut, not stretched', () => {
    const html = renderToStaticMarkup(
      <PeopleNotesCell people={parsePeople('PEOPLE: Michael D. Morrison – Business Coach and Host of Small Business Pivots (lead listed as BOSS Business Ownership Simplified)')} hasNotes />
    );
    expect(html).toContain('w-0 min-w-0 truncate');
    expect(html).toContain('title="Michael D. Morrison – Business Coach and Host');
  });

  it('says No one found, or a dash without notes', () => {
    expect(renderToStaticMarkup(<PeopleNotesCell people={[]} hasNotes />)).toContain('No one found');
    expect(renderToStaticMarkup(<PeopleNotesCell people={[]} hasNotes={false} />)).toContain('—');
  });
});

describe('PrimePocHeader', () => {
  const bulk = { selectableCount: 12, companyCount: 9, selectedCount: 3, onToggleAll: vi.fn(), onFindSelected: vi.fn(), onFindAll: vi.fn(), onDownload: vi.fn() };

  it('shows the select-all tick, the label and a Find emails button with the ticked count', () => {
    const html = renderToStaticMarkup(<PrimePocHeader bulk={bulk} />);
    expect(html).toContain('Prime POC');
    expect(html).toContain('Find emails');
    expect(html).toContain('aria-label="Select every founder with a name"');
    expect(html).toMatch(/>3<\/span>/); // the count badge
  });

  it('is just the label without bulk actions', () => {
    const html = renderToStaticMarkup(<PrimePocHeader />);
    expect(html).toContain('Prime POC');
    expect(html).not.toContain('Find emails');
  });
});

describe('CompanyTableRow with the Padda note', () => {
  it('puts Dr. Gurpreet Singh Padda in Prime POC with a tick, and keeps people out of Notes', () => {
    const html = row(PADDA_NOTES);
    expect(html).toContain('Dr. Gurpreet Singh Padda');
    expect(html).toContain('aria-label="Select Dr. Gurpreet Singh Padda"');
    expect(html).toContain('only 70 subs and most videos get 15-90 views');
    expect(html).not.toContain('Founder-led');
    expect(html).not.toContain('Find email for');
  });

  it('ticks the founder whose key is selected', () => {
    const person = parsePeople(PADDA_NOTES, 'Padda Institute')[0];
    const html = row(PADDA_NOTES, true, new Set([founderKey('padda institute', person)]));
    expect(html).toMatch(/checked=""[^>]*aria-label="Select Dr\. Gurpreet Singh Padda"|aria-label="Select Dr\. Gurpreet Singh Padda"[^>]*checked=""/);
  });

  it('shows no ticks when the user cannot manage the lead', () => {
    expect(row(PADDA_NOTES, false)).not.toContain('aria-label="Select Dr. Gurpreet');
  });
});
