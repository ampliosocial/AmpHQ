import { describe, it, expect } from 'vitest';
import { toFindLeadsArgs, estimatePeopleRun, companyForLead, DEFAULT_PEOPLE_FILTER, readTaskReply } from './people';

describe('readTaskReply', () => {
  it('reads a background task from a top-level reply (real find_emails_for_leads reply)', () => {
    expect(readTaskReply({ message: 'Started', status: 'in_progress', list_id: 28457, task_id: 146567 })).toEqual({
      taskId: 146567,
      done: false,
    });
  });

  it('reads a task nested under result (real find_leads_for_companies reply)', () => {
    expect(readTaskReply({ result: { search_complete: true, task_id: 146566 } })).toEqual({ taskId: 146566, done: true });
    expect(readTaskReply({ result: { status: 'in_progress', task_id: 7 } })).toEqual({ taskId: 7, done: false });
  });

  it('is not done when the reply has no task id and no completion flag', () => {
    expect(readTaskReply({ result: { message: 'Started' } })).toEqual({ taskId: null, done: false });
  });
});

describe('toFindLeadsArgs', () => {
  it('sends the filter to Oppora as Standard-only Find People arguments', () => {
    const args = toFindLeadsArgs(
      {
        ...DEFAULT_PEOPLE_FILTER,
        managementLevels: ['C-Level', 'Owner / Partner'],
        departments: ['Marketing'],
        titles: ['Founder', 'CEO'],
        leadLimit: 2,
        experience: '',
      },
      { listId: 28457, companyIds: [1586252] }
    );
    expect(args).toEqual({
      list_id: 28457,
      company_ids: [1586252],
      management_level: ['C-Level', 'Owner / Partner'],
      departments: ['Marketing'],
      title: ['Founder', 'CEO'],
      lead_limit: 2,
      source_tiers: ['standard'],
    });
  });

  it('leaves out optional filters that are empty', () => {
    const args = toFindLeadsArgs({ ...DEFAULT_PEOPLE_FILTER, managementLevels: ['C-Level'] }, { listId: 1, companyIds: [2] });
    expect(Object.keys(args).sort()).toEqual(
      ['company_ids', 'departments', 'lead_limit', 'list_id', 'management_level', 'source_tiers'].sort()
    );
  });
});

describe('estimatePeopleRun with Find again', () => {
  it('includes already-searched companies when Find again is on', () => {
    const companies = [
      { website: 'acme.com', searched: false },
      { website: 'gamma.com', searched: true },
      { website: '', searched: true },
    ];
    expect(estimatePeopleRun(companies, 2, { findAgain: true })).toEqual({
      toSearch: 2,
      alreadySearched: 1,
      noWebsite: 1,
      maxPeopleCredits: 4,
      maxEmailCredits: 4,
    });
    expect(estimatePeopleRun(companies, 2, { findAgain: false }).toSearch).toBe(1);
  });
});

describe('estimatePeopleRun', () => {
  it('counts companies to search and the most the run can cost', () => {
    const est = estimatePeopleRun(
      [
        { website: 'acme.com', searched: false },
        { website: 'beta.io', searched: false },
        { website: 'gamma.com', searched: true },
        { website: '', searched: false },
      ],
      3
    );
    // 2 companies x 3 people: up to 6 credits for people and up to 6 for their emails.
    expect(est).toEqual({ toSearch: 2, alreadySearched: 1, noWebsite: 1, maxPeopleCredits: 6, maxEmailCredits: 6 });
  });
});

describe('companyForLead', () => {
  const companies = [
    { id: 'a', company: 'Ryonet', website: 'https://www.screenprinting.com' },
    { id: 'b', company: 'M&A Science', website: 'http://mascience.com' },
  ];

  it('matches a person to the company by website domain', () => {
    expect(companyForLead({ company_domain: 'screenprinting.com', company_name: 'Ryonet Corp' }, companies)?.id).toBe('a');
  });

  it('falls back to the company name when Oppora has a different domain', () => {
    expect(companyForLead({ company_domain: 'mascience.io', company_name: 'm&a science' }, companies)?.id).toBe('b');
  });

  it('returns null for people at other companies in the list', () => {
    expect(companyForLead({ company_domain: 'other.com', company_name: 'Other' }, companies)).toBeNull();
  });
});
