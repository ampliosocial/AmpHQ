import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import PeopleNotesCell from './PeopleNotesCell';
import { CompanyTableRow, type CompanyGroup } from './rows/CompanyTableRow';
import { parsePeople } from '@/lib/peopleNotes';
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
    companyKey: 'padda', companyName: 'Padda Institute', industry: 'Medical Practices', employees: '11–50', revenue: '',
    website: 'https://painmd.tv', youtube: '', linkedin: '', people: [], primaryLead: lead, pocName: '', icp_tier: '',
    outreach_channel: '', status: 'new', linkedin_status: 'new', touches: [], linkedin_touches: [], notes,
  };
}

const row = (notes: string, canFind = true) =>
  renderToStaticMarkup(
    <table>
      <tbody>
        <CompanyTableRow
          companyGroup={group(notes)}
          isSelected={false}
          canManageLeads={canFind}
          activeStatuses={[]}
          onSelectCompany={vi.fn()}
          onUpdateField={vi.fn()}
          onDeleteLead={vi.fn()}
          onEditNotes={vi.fn()}
          onFindHostEmail={vi.fn()}
        />
      </tbody>
    </table>
  );

describe('PeopleNotesCell', () => {
  it('shows name and designation with an email button for each named person', () => {
    const html = renderToStaticMarkup(
      <PeopleNotesCell people={parsePeople('PEOPLE: Kison Patel – Founder; Name not shown – CMO')} hasNotes onFindEmail={() => {}} />
    );
    expect(html).toContain('Kison Patel');
    expect(html).toContain('– Founder');
    expect(html).toContain('Name not shown');
    expect(html).toContain('aria-label="Find email for Kison Patel"');
    expect(html).toContain('disabled=""'); // the unnamed person's button
    expect(html).toContain('rgba(22, 163, 74, 0.07)'); // light green
  });

  it('shows two people and a View button when there are more', () => {
    const html = renderToStaticMarkup(
      <PeopleNotesCell people={parsePeople('PEOPLE: A One – Founder; B Two – Co-founder; C Three – CMO; D Four – COO')} hasNotes onFindEmail={() => {}} />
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
    expect(html).toContain('w-0 min-w-0 truncate'); // contributes no intrinsic width to the table column
    expect(html).toContain('title="Michael D. Morrison – Business Coach and Host'); // full text on hover
  });

  it('says No one found, or a dash without notes, and has no buttons without a handler', () => {
    expect(renderToStaticMarkup(<PeopleNotesCell people={[]} hasNotes />)).toContain('No one found');
    expect(renderToStaticMarkup(<PeopleNotesCell people={[]} hasNotes={false} />)).toContain('—');
    expect(renderToStaticMarkup(<PeopleNotesCell people={parsePeople('PEOPLE: A One – Founder')} hasNotes />)).not.toContain('<button');
  });
});

describe('CompanyTableRow with the Padda note', () => {
  it('puts Dr. Gurpreet Singh Padda in People notes and keeps people out of Notes', () => {
    const html = row(PADDA_NOTES);
    expect(html).toContain('Dr. Gurpreet Singh Padda');
    expect(html).toContain('aria-label="Find email for Dr. Gurpreet Singh Padda"');
    // the Notes preview is the research line, not the people
    expect(html).toContain('only 70 subs and most videos get 15-90 views');
    expect(html).not.toContain('Founder-led');
    expect(html).not.toContain('likely'); // no Founder / likely pill any more
    expect(html).not.toContain('Founder ·');
  });

  it('shows no email button when the user cannot manage the lead', () => {
    expect(row(PADDA_NOTES, false)).not.toContain('Find email for');
  });
});
