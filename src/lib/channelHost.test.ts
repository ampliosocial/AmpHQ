import { describe, it, expect } from 'vitest';
import { detectChannelHost, hostPeople } from './channelHost';

const notes = (channelType: string, extra = '') => `CHANNEL TYPE: ${channelType}\n${extra}\nWHAT'S GOOD\n• weekly episodes`;

describe('detectChannelHost: the structured HOST line (new skill format)', () => {
  it('reads a confirmed C-level host', () => {
    expect(detectChannelHost(notes('Executive-led (Summit Recruiting)', 'HOST: CEO · Mark Lee · Confirmed (About page)'))).toEqual({
      kind: 'c_level',
      confidence: 'confirmed',
      name: 'Mark Lee',
      title: 'CEO',
      evidence: 'About page',
      searchTitles: ['CEO'],
    });
  });

  it('reads a likely founder host', () => {
    expect(detectChannelHost(notes('Founder-led', 'HOST: Founder · Kison Patel · Likely (channel banner)'))).toMatchObject({
      kind: 'founder',
      confidence: 'likely',
      name: 'Kison Patel',
      searchTitles: ['Founder', 'Co-Founder', 'CEO'],
    });
  });

  it('keeps a partial name and handles multiple hosts', () => {
    expect(detectChannelHost(notes('Founder-led', 'HOST: Founder · Ryan (surname not confirmed) · Likely (video intros)'))).toMatchObject({
      kind: 'founder',
      confidence: 'likely',
      name: 'Ryan (surname not confirmed)',
    });
    expect(
      detectChannelHost(notes('Founder-led', 'HOST: Co-Founder (one of multiple hosts) · Jane Doe, John Roe · Confirmed (About page)'))
    ).toMatchObject({ kind: 'founder', confidence: 'confirmed', name: 'Jane Doe, John Roe' });
    expect(detectChannelHost(notes('Company-led', 'HOST: Multiple hosts · Mike Canet, Ryan Herbert · Not confirmed (podcast artwork)'))).toBeNull();
    expect(detectChannelHost(notes('Company-led', 'HOST: Host · Priya Shah · Likely (video intros)'))).toBeNull();
  });

  it('gives no marker when the host is not a founder or C-level', () => {
    expect(detectChannelHost(notes('Company-led', 'HOST: Team / other · name not confirmed · Not confirmed'))).toBeNull();
  });
});

describe('detectChannelHost: existing notes (CHANNEL TYPE wording, real examples)', () => {
  it('Founder-led with the host named and confirmed', () => {
    expect(
      detectChannelHost(notes('Founder-led (Nick Koumalatsos, ex-Marine Raider turned entrepreneur, personal-brand channel; he is the host and face)'))
    ).toMatchObject({ kind: 'founder', confidence: 'confirmed', name: 'Nick Koumalatsos' });
  });

  it('Founder-led but still to be confirmed', () => {
    expect(
      detectChannelHost(
        notes('Founder-led (host Kison Patel per the channel banner, believed to be the founder/CEO of DealRoom; confirm his title before mailing)')
      )
    ).toMatchObject({ kind: 'founder', confidence: 'likely', name: 'Kison Patel' });
    expect(
      detectChannelHost(
        notes('Founder-led (Ryonet, a screen printing supplies and education brand; "Ryan" is the on-camera host, believed to be the founder; confirm before mailing)')
      )
    ).toMatchObject({ kind: 'founder', confidence: 'likely', name: null });
  });

  it('reads names with Dr. and never takes the company name for the host', () => {
    expect(
      detectChannelHost(notes('Founder-led (Dr. John Chuback, board-certified vascular surgeon with his own practice; he is the only host)'))
    ).toMatchObject({ kind: 'founder', confidence: 'confirmed', name: 'John Chuback' });
    expect(
      detectChannelHost(
        notes('Founder-led (Copper Digital, AI documentation for home health agencies; host appears to be the founder, not confirmed, check LinkedIn)'),
        'Copper Digital'
      )
    ).toMatchObject({ kind: 'founder', confidence: 'likely', name: null });
  });

  it('Company-led but likely founder-led', () => {
    expect(
      detectChannelHost(notes('Company-led, likely founder-led (Agent Elite, Inc., an Inc. 5000 real-estate agent marketing company; two hosts appear)'))
    ).toMatchObject({ kind: 'founder', confidence: 'likely' });
  });

  it('Executive-led', () => {
    expect(detectChannelHost(notes('Executive-led (CEO Jane Smith hosts the weekly show)'))).toMatchObject({
      kind: 'c_level',
      confidence: 'confirmed',
      name: 'Jane Smith',
      title: 'CEO',
    });
  });

  it('no marker for company-run, organization-run or unconfirmed hosts', () => {
    expect(detectChannelHost(notes('Company-run (CMIT Solutions, a franchised IT services brand; no single founder host)'))).toBeNull();
    expect(
      detectChannelHost(notes('Company-led (Engler IT, an MSP; podcast host not confirmed, likely the owner or a senior leader, check LinkedIn)'))
    ).toBeNull();
    expect(detectChannelHost(notes('Organization-run (medical society, team-run)'))).toBeNull();
    expect(detectChannelHost('')).toBeNull();
    expect(detectChannelHost('Random notes without a channel type')).toBeNull();
  });
});

describe('hostPeople', () => {
  it('turns the host name field into people to search, first and last name split', () => {
    expect(hostPeople('Kison Patel')).toEqual([{ full: 'Kison Patel', first: 'Kison', last: 'Patel' }]);
    expect(hostPeople('Dr. John Chuback')).toEqual([{ full: 'John Chuback', first: 'John', last: 'Chuback' }]);
    expect(hostPeople('Ryan (surname not confirmed)')).toEqual([{ full: 'Ryan', first: 'Ryan', last: '' }]);
    expect(hostPeople('Mike Canet, Ryan Herbert')).toEqual([
      { full: 'Mike Canet', first: 'Mike', last: 'Canet' },
      { full: 'Ryan Herbert', first: 'Ryan', last: 'Herbert' },
    ]);
    expect(hostPeople('Mary Ann de la Cruz')).toEqual([{ full: 'Mary Ann de la Cruz', first: 'Mary', last: 'Ann de la Cruz' }]);
    expect(hostPeople(null)).toEqual([]);
  });
});
