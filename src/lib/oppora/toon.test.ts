import { describe, it, expect } from 'vitest';
import { decodeOpporaToon } from './toon';

describe('decodeOpporaToon', () => {
  it('reads the bracketed lists Oppora sends (real create_companies_bulk reply)', () => {
    const text = [
      'company_ids[2]: [1586376, 790864]',
      'added_to_list: 2',
      'list_id: 28458',
      'list_url: "https://app.oppora.ai/list/28458/company"',
      'message: Added 2 companies to the list.',
    ].join('\n');
    expect(decodeOpporaToon(text)).toMatchObject({ company_ids: [1586376, 790864], added_to_list: 2, list_id: 28458 });
  });

  it('reads bracketed lists inside nested objects and lists of words', () => {
    const text = ['result:', '  lead_ids[2]: [10674534, 11099944]', 'departments[2]: [Arts and Design, Consulting]'].join('\n');
    expect(decodeOpporaToon(text)).toEqual({
      result: { lead_ids: [10674534, 11099944] },
      departments: ['Arts and Design', 'Consulting'],
    });
  });

  it('reads table rows whose quoted text spans several lines (real list_my_saved_leads reply)', () => {
    const text = [
      'results[2]{lead_id,first_name,summary,email}:',
      '  7682726,Richard,"Most recent, founded a new initiative.',
      '',
      'Authoring a new book, \\"the space of\\" more.",richard@copper.com',
      '  10674725,Scott,null,scott@copper.com',
    ].join('\n');
    expect(decodeOpporaToon(text)).toEqual({
      results: [
        {
          lead_id: 7682726,
          first_name: 'Richard',
          summary: 'Most recent, founded a new initiative.\n\nAuthoring a new book, "the space of" more.',
          email: 'richard@copper.com',
        },
        { lead_id: 10674725, first_name: 'Scott', summary: null, email: 'scott@copper.com' },
      ],
    });
  });

  it('still reads tables (real list_my_saved_leads reply)', () => {
    const text = [
      'total: 1',
      'results[1]{lead_id,first_name,email,email_status}:',
      '  10674534,Brandon,bschmunk@ryonet.com,valid',
    ].join('\n');
    expect(decodeOpporaToon(text)).toEqual({
      total: 1,
      results: [{ lead_id: 10674534, first_name: 'Brandon', email: 'bschmunk@ryonet.com', email_status: 'valid' }],
    });
  });
});
