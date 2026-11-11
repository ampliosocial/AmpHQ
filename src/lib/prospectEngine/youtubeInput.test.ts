import { describe, it, expect } from 'vitest';
import { parsePlaylistInput, parseSeedInput, extractDescriptionLinks, pickCompanyWebsite, youtubeQuotaDate } from './youtubeInput';

describe('parsePlaylistInput', () => {
  it('reads the playlist id from the usual YouTube links', () => {
    const id = 'PLrAXtmErZgOeiKm4sgNOknGvNjby9efdf';
    expect(parsePlaylistInput(`https://www.youtube.com/playlist?list=${id}`)).toEqual({ playlistId: id });
    expect(parsePlaylistInput(`https://youtube.com/watch?v=dQw4w9WgXcQ&list=${id}&index=3`)).toEqual({ playlistId: id });
    expect(parsePlaylistInput(`https://m.youtube.com/playlist?list=${id}&si=abc`)).toEqual({ playlistId: id });
    expect(parsePlaylistInput(`https://music.youtube.com/playlist?list=${id}`)).toEqual({ playlistId: id });
    expect(parsePlaylistInput(`  ${id}  `)).toEqual({ playlistId: id });
  });

  it('explains what is wrong with links that are not playlists', () => {
    expect(parsePlaylistInput('')).toEqual({ error: 'Paste a YouTube playlist link.' });
    expect(parsePlaylistInput('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toEqual({
      error: "This link is a single video, not a playlist. Open the playlist and copy its link (it contains 'list=').",
    });
    expect(parsePlaylistInput('https://example.com/playlist?list=PLabcdefghijk')).toEqual({
      error: 'That is not a YouTube link.',
    });
    expect(parsePlaylistInput('https://www.youtube.com/watch?v=abc&list=RDdQw4w9WgXcQ')).toEqual({
      error: "YouTube Mix playlists (auto-generated) can't be read. Use a playlist you or someone else created.",
    });
  });
});

describe('extractDescriptionLinks / pickCompanyWebsite', () => {
  const description = `We help SaaS founders grow.
Website: https://www.acme.io/?utm_source=yt
Follow us: https://twitter.com/acme and https://www.linkedin.com/company/acme
Book a call → acme.io/book
Podcast: https://open.spotify.com/show/123`;

  it('finds every link in a channel description, without trailing punctuation', () => {
    expect(extractDescriptionLinks(description)).toEqual([
      'https://www.acme.io/?utm_source=yt',
      'https://twitter.com/acme',
      'https://www.linkedin.com/company/acme',
      'https://acme.io/book',
      'https://open.spotify.com/show/123',
    ]);
  });

  it('picks the first link that is a company website, not a social or podcast profile', () => {
    expect(pickCompanyWebsite(extractDescriptionLinks(description))).toBe('https://www.acme.io');
    expect(pickCompanyWebsite(['https://instagram.com/x', 'https://linktr.ee/x'])).toBeNull();
  });
});

describe('youtubeQuotaDate', () => {
  it("uses YouTube's Pacific-time day, which is when the free quota resets", () => {
    // 05:30 UTC on Nov 12 is still Nov 11 in California.
    expect(youtubeQuotaDate(new Date('2026-11-12T05:30:00Z'))).toBe('2026-11-11');
    expect(youtubeQuotaDate(new Date('2026-11-12T09:30:00Z'))).toBe('2026-11-12');
  });
});

describe('parseSeedInput', () => {
  it('accepts single video links as video seeds', () => {
    expect(parseSeedInput('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toEqual({ kind: 'video', id: 'dQw4w9WgXcQ' });
    expect(parseSeedInput('https://youtu.be/dQw4w9WgXcQ?si=x')).toEqual({ kind: 'video', id: 'dQw4w9WgXcQ' });
    expect(parseSeedInput('https://www.youtube.com/shorts/dQw4w9WgXcQ')).toEqual({ kind: 'video', id: 'dQw4w9WgXcQ' });
    expect(parseSeedInput('https://www.youtube.com/live/dQw4w9WgXcQ')).toEqual({ kind: 'video', id: 'dQw4w9WgXcQ' });
  });

  it('treats links with list= as playlists, and explains anything else', () => {
    expect(parseSeedInput('https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PLrAXtmErZgOeiKm4sgNOknGvNjby9efdf')).toEqual({
      kind: 'playlist',
      id: 'PLrAXtmErZgOeiKm4sgNOknGvNjby9efdf',
    });
    expect(parseSeedInput('https://www.youtube.com/@acme')).toEqual({
      error: "Paste a playlist link or a video link. Channel pages can't be used as seeds yet.",
    });
    expect(parseSeedInput('https://example.com/watch?v=dQw4w9WgXcQ')).toEqual({ error: 'That is not a YouTube link.' });
  });
});
