/**
 * Pure helpers for the YouTube Prospect Engine: reading user input and YouTube text.
 * No network calls here, so everything is unit-tested.
 */

const YOUTUBE_HOSTS = ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtu.be'];
const PLAYLIST_ID = /^[A-Za-z0-9_-]{12,64}$/;

/** A playlist id from a pasted YouTube link (or a bare id), or a plain-English reason it can't be used. */
export function parsePlaylistInput(input: string): { playlistId: string } | { error: string } {
  const raw = (input || '').trim();
  if (!raw) return { error: 'Paste a YouTube playlist link.' };

  let listId: string | null = null;
  if (PLAYLIST_ID.test(raw)) {
    listId = raw;
  } else {
    let url: URL;
    try {
      url = new URL(/^[a-z]+:\/\//i.test(raw) ? raw : `https://${raw}`);
    } catch {
      return { error: 'That is not a YouTube link.' };
    }
    if (!YOUTUBE_HOSTS.includes(url.hostname.toLowerCase())) return { error: 'That is not a YouTube link.' };
    listId = url.searchParams.get('list');
    if (!listId) {
      const isVideo = url.searchParams.has('v') || url.hostname.toLowerCase() === 'youtu.be' || url.pathname.startsWith('/shorts/');
      return {
        error: isVideo
          ? "This link is a single video, not a playlist. Open the playlist and copy its link (it contains 'list=')."
          : "Couldn't find a playlist in this link. Copy the playlist's link (it contains 'list=').",
      };
    }
  }

  // Mixes (RD...) are generated per viewer and aren't available through the YouTube Data API.
  if (/^RD/.test(listId)) {
    return { error: "YouTube Mix playlists (auto-generated) can't be read. Use a playlist you or someone else created." };
  }
  if (!PLAYLIST_ID.test(listId)) return { error: "That playlist id doesn't look right. Copy the playlist's link again." };
  return { playlistId: listId };
}

const TRAILING_PUNCTUATION = /[.,;:!?)\]}'"»]+$/;
// Full URLs, or bare domains with a common business TLD (e.g. "acme.io/book"); not parts of email addresses.
const LINK = /(https?:\/\/[^\s<>"'()[\]{}]+)|(?<![@\w./-])((?:[a-z0-9-]+\.)+(?:com|io|co|net|org|ai|app|dev|agency|studio|tv|uk|us|ca|au|biz|tech|digital|media|consulting)(?:\/[^\s<>"'()[\]{}]*)?)/gi;

/** Every link in a channel description, in order, cleaned of trailing punctuation and de-duplicated. */
export function extractDescriptionLinks(text: string | null | undefined): string[] {
  const out: string[] = [];
  for (const m of String(text || '').matchAll(LINK)) {
    let link = (m[1] || m[2] || '').replace(TRAILING_PUNCTUATION, '');
    if (!link) continue;
    if (!/^https?:\/\//i.test(link)) link = `https://${link}`;
    if (!out.includes(link)) out.push(link);
  }
  return out;
}

/** Hosts that are profiles or tools, not a company's own website. */
const NOT_A_COMPANY_SITE = [
  'youtube.com', 'youtu.be', 'twitter.com', 'x.com', 'linkedin.com', 'facebook.com', 'fb.com', 'instagram.com',
  'tiktok.com', 'threads.net', 'linktr.ee', 'beacons.ai', 'bio.link', 'spotify.com', 'apple.com', 'anchor.fm',
  'patreon.com', 'discord.gg', 'discord.com', 't.me', 'wa.me', 'bit.ly', 'amzn.to', 'amazon.com', 'google.com',
  'goo.gl', 'medium.com', 'substack.com', 'calendly.com', 'gumroad.com', 'podcasts.google.com', 'buzzsprout.com',
  'podbean.com', 'pinterest.com', 'reddit.com', 'github.com', 'snapchat.com', 'twitch.tv', 'eventbrite.com',
];

/** The first description link that looks like the company's own website, as its origin (e.g. https://www.acme.io). */
export function pickCompanyWebsite(links: string[]): string | null {
  for (const link of links) {
    let url: URL;
    try {
      url = new URL(link);
    } catch {
      continue;
    }
    const host = url.hostname.toLowerCase();
    const bare = host.replace(/^www\./, '');
    if (NOT_A_COMPANY_SITE.some((h) => bare === h || bare.endsWith(`.${h}`))) continue;
    return url.origin;
  }
  return null;
}

/** Today's date on YouTube's quota clock (Pacific time), e.g. "2026-11-11". The free quota resets at midnight PT. */
export function youtubeQuotaDate(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Los_Angeles',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

/** A seed from a pasted link: a playlist (links with list=) or a single video, whose channel becomes a seed. */
export function parseSeedInput(input: string): { kind: 'playlist' | 'video'; id: string } | { error: string } {
  const raw = (input || '').trim();
  if (!raw) return { error: 'Paste a YouTube playlist or video link.' };
  if (/[?&]list=/.test(raw) || PLAYLIST_ID.test(raw)) {
    const p = parsePlaylistInput(raw);
    return 'error' in p ? p : { kind: 'playlist', id: p.playlistId };
  }
  let url: URL;
  try {
    url = new URL(/^[a-z]+:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return { error: 'That is not a YouTube link.' };
  }
  const host = url.hostname.toLowerCase();
  if (!YOUTUBE_HOSTS.includes(host)) return { error: 'That is not a YouTube link.' };
  const id =
    host === 'youtu.be'
      ? url.pathname.slice(1).split('/')[0]
      : url.searchParams.get('v') || url.pathname.match(/^\/(?:shorts|live|embed)\/([^/?#]+)/)?.[1] || '';
  if (VIDEO_ID.test(id)) return { kind: 'video', id };
  return { error: "Paste a playlist link or a video link. Channel pages can't be used as seeds yet." };
}
