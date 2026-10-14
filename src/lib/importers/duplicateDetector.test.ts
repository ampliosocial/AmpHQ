import { describe, it, expect } from 'vitest';
import {
  detectDuplicateLeads,
  normalizeYoutubeUrl,
  normalizeWebsiteUrl,
  normalizeCompanyName,
} from './duplicateDetector';
import { Guest } from '@/types/crm';

describe('duplicateDetector', () => {
  describe('normalizeYoutubeUrl', () => {
    it('normalizes handles and handles subpaths', () => {
      expect(normalizeYoutubeUrl('https://www.youtube.com/@AlexHormozi')).toBe('@alexhormozi');
      expect(normalizeYoutubeUrl('https://youtube.com/@AlexHormozi/videos')).toBe('@alexhormozi');
      expect(normalizeYoutubeUrl('https://www.youtube.com/@AlexHormozi/featured?sub_confirmation=1')).toBe('@alexhormozi');
    });

    it('normalizes channel IDs', () => {
      expect(normalizeYoutubeUrl('https://www.youtube.com/channel/UC1234567890abcdef')).toBe('uc1234567890abcdef');
    });

    it('normalizes custom URLs', () => {
      expect(normalizeYoutubeUrl('https://www.youtube.com/c/HubSpot')).toBe('/c/hubspot');
    });
  });

  describe('normalizeWebsiteUrl', () => {
    it('normalizes domains and strips protocols and slashes', () => {
      expect(normalizeWebsiteUrl('https://www.stripe.com/')).toBe('stripe.com');
      expect(normalizeWebsiteUrl('http://stripe.com?ref=123')).toBe('stripe.com');
    });
  });

  describe('normalizeCompanyName', () => {
    it('filters out generic placeholders', () => {
      expect(normalizeCompanyName('N/A')).toBe('');
      expect(normalizeCompanyName('None')).toBe('');
      expect(normalizeCompanyName('-')).toBe('');
      expect(normalizeCompanyName('Podcast')).toBe('');
      expect(normalizeCompanyName('Self-Employed')).toBe('');
    });

    it('retains real company names', () => {
      expect(normalizeCompanyName('Apple Inc')).toBe('apple inc');
      expect(normalizeCompanyName('Acme Studio')).toBe('acme studio');
    });
  });

  describe('detectDuplicateLeads', () => {
    const existingGuests: Guest[] = [
      {
        id: '1',
        name: 'John Doe',
        company: 'Stripe',
        youtube: 'https://www.youtube.com/@stripe',
        website: 'https://stripe.com',
        email: 'john@stripe.com',
        status: 'new',
        agency_id: 'agency-1',
        touches: [],
      } as unknown as Guest,
    ];

    it('detects duplicates against existing database leads', () => {
      const incoming = [
        {
          name: 'Stripe Rep',
          company: 'Stripe',
          youtube: 'https://youtube.com/@stripe/videos', // Duplicate variant
        },
        {
          name: 'Jane New',
          company: 'NewCo',
          youtube: 'https://youtube.com/@newco',
        },
      ];

      const result = detectDuplicateLeads(incoming, existingGuests, 'yt_sorting');
      expect(result.hasDuplicates).toBe(true);
      expect(result.duplicateLeads.length).toBe(1);
      expect(result.nonDuplicateLeads.length).toBe(1);
      expect(result.nonDuplicateLeads[0].company).toBe('NewCo');
    });

    it('detects duplicates within the same batch (file self-deduplication)', () => {
      const incoming = [
        {
          name: 'Channel A',
          company: 'Brand Alpha',
          youtube: 'https://youtube.com/@brandalpha',
        },
        {
          name: 'Channel A Duplicate',
          company: 'Brand Alpha',
          youtube: 'https://youtube.com/@brandalpha/featured',
        },
      ];

      const result = detectDuplicateLeads(incoming, [], 'yt_sorting');
      expect(result.hasDuplicates).toBe(true);
      expect(result.duplicateLeads.length).toBe(1);
      expect(result.nonDuplicateLeads.length).toBe(1);
    });

    it('works in outreach pipeline with emails', () => {
      const incoming = [
        {
          name: 'John',
          email: 'JOHN@STRIPE.COM', // Duplicate email
        },
        {
          name: 'Alice',
          email: 'alice@other.com',
        },
      ];

      const result = detectDuplicateLeads(incoming, existingGuests, 'lead');
      expect(result.hasDuplicates).toBe(true);
      expect(result.duplicateLeads.length).toBe(1);
      expect(result.nonDuplicateLeads.length).toBe(1);
      expect(result.nonDuplicateLeads[0].email).toBe('alice@other.com');
    });

    it('allows multiple people belonging to the same company in lead mode', () => {
      // Existing company in the set
      const existingCompanyLeads: Guest[] = [
        {
          id: 'comp-1',
          name: 'Sage Network',
          company: 'Sage Network',
          website: 'https://lockstep.io',
          youtube: 'https://www.youtube.com/c/SageUSA',
          status: 'new',
          agency_id: 'agency-1',
          touches: [],
        } as unknown as Guest,
      ];

      // Incoming Shortlisted people associated with Sage Network
      const incomingPeople = [
        {
          name: 'Anna Mkrtchyan',
          company: 'Sage Network',
          role: 'CFO',
          linkedin: 'https://www.linkedin.com/in/anna-mkrtchyan-ab856a28',
        },
        {
          name: 'Randy Hill',
          company: 'Sage Network',
          role: 'Managing Partner and CEO',
          email: 'rh@sage.com',
          linkedin: 'https://www.linkedin.com/in/randy-hill-361b509',
        },
      ];

      const result = detectDuplicateLeads(incomingPeople, existingCompanyLeads, 'lead');
      expect(result.hasDuplicates).toBe(false);
      expect(result.nonDuplicateLeads.length).toBe(2);
      expect(result.duplicateLeads.length).toBe(0);
    });
  });
});

