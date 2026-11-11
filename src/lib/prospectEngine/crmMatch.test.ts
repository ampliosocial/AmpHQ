import { describe, it, expect } from 'vitest';
import { buildCrmIndex, matchChannelToCrm, normaliseCompanyName } from './crmMatch';

const crm = buildCrmIndex([
  { id: 'g1', company: 'M&A Science', website: 'http://mascience.com', youtube: 'https://www.youtube.com/c/MAScience', channelId: 'UCjK6qpLfDkfMIdaqw63-fBQ', where: 'Lead Pipeline' },
  { id: 'g2', company: 'Acme, Inc.', website: 'https://www.acme.io/about', youtube: 'https://youtube.com/@acmehq', channelId: null, where: 'Client' },
  { id: 'g3', company: 'Brightline Marketing', website: '', youtube: '', channelId: null, where: 'YT Sorting' },
]);

describe('matchChannelToCrm', () => {
  it('matches by YouTube channel id first', () => {
    expect(matchChannelToCrm({ channelId: 'UCjK6qpLfDkfMIdaqw63-fBQ', customUrl: null, website: null, title: 'Other name' }, crm)).toEqual({
      guestId: 'g1',
      company: 'M&A Science',
      matchedBy: 'YouTube channel',
      where: 'Lead Pipeline',
    });
  });

  it('matches by YouTube handle, then website domain, then company name', () => {
    expect(matchChannelToCrm({ channelId: 'UCx', customUrl: '@AcmeHQ', website: null, title: 'x' }, crm)?.matchedBy).toBe('YouTube handle');
    expect(matchChannelToCrm({ channelId: 'UCx', customUrl: null, website: 'https://acme.io', title: 'x' }, crm)).toMatchObject({
      guestId: 'g2',
      matchedBy: 'Website domain',
    });
    expect(matchChannelToCrm({ channelId: 'UCx', customUrl: null, website: null, title: 'Brightline Marketing' }, crm)).toMatchObject({
      guestId: 'g3',
      matchedBy: 'Company name',
    });
  });

  it('returns null for a channel the CRM does not know', () => {
    expect(matchChannelToCrm({ channelId: 'UCnew', customUrl: '@new', website: 'https://new.io', title: 'New Co' }, crm)).toBeNull();
  });
});

describe('normaliseCompanyName', () => {
  it('ignores case, punctuation and legal suffixes', () => {
    expect(normaliseCompanyName('Acme, Inc.')).toBe('acme');
    expect(normaliseCompanyName('The ACME Company LLC')).toBe('acme');
    expect(normaliseCompanyName('M&A Science')).toBe('m&a science');
  });
});
