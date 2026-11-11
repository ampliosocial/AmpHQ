/**
 * Google Drive link helpers for the client portal.
 * Files must be shared as "Anyone with the link – Viewer" for these to work
 * without the client signing in to Google.
 */

/** The file id in a Drive file link, or '' (folders and other sites return ''). */
export function driveFileId(url: string | undefined | null): string {
  if (!url) return '';
  const u = url.trim();
  if (!/drive\.google\.com|docs\.google\.com|drive\.usercontent\.google\.com/i.test(u)) return '';
  if (/\/folders\//i.test(u)) return '';
  const byPath = u.match(/\/(?:file\/)?d\/([A-Za-z0-9_-]{10,})/);
  if (byPath) return byPath[1];
  const byQuery = u.match(/[?&]id=([A-Za-z0-9_-]{10,})/);
  return byQuery ? byQuery[1] : '';
}

export const isDriveFolder = (url: string | undefined | null): boolean =>
  !!url && /drive\.google\.com\/drive\/(?:u\/\d+\/)?folders\//i.test(url);

/** Embeddable player / viewer for a Drive file. */
export const drivePreviewUrl = (id: string) => `https://drive.google.com/file/d/${id}/preview`;

/** A still image of a Drive file (works for images and videos). */
export const driveThumbUrl = (id: string, width = 640) =>
  `https://drive.google.com/thumbnail?id=${id}&sz=w${width}`;

/**
 * Direct download of a Drive file. confirm=t skips Drive's "can't scan this
 * large file for viruses" page, so big videos start downloading straight away
 * instead of opening Drive.
 */
export const driveDownloadUrl = (id: string) =>
  `https://drive.usercontent.google.com/download?id=${id}&export=download&confirm=t`;

/** Where a Download button should point: Drive files download directly, anything else as-is. */
export function downloadHref(url: string | undefined | null): string {
  if (!url) return '';
  const id = driveFileId(url);
  return id ? driveDownloadUrl(id) : url;
}

/**
 * Start downloads without leaving the page.
 * Drive's download address answers "save as file" (Content-Disposition:
 * attachment), so following it from this tab starts the download and the page
 * stays where it is. A hidden frame does not work: Drive forbids being framed.
 * Several files go a second apart (the browser may ask once to allow
 * multiple downloads). Folder links and other pages open in a new tab.
 */
export function startDownloads(urls: string[]) {
  const list = urls.filter(Boolean);
  const open = (href: string, newTab: boolean) => {
    const a = document.createElement('a');
    a.href = href;
    a.rel = 'noopener noreferrer';
    if (newTab) a.target = '_blank';
    else a.setAttribute('download', '');
    document.body.appendChild(a);
    a.click();
    a.remove();
  };
  list.forEach((url, i) => {
    const direct = !!driveFileId(url) || /\.(mp4|mov|m4v|webm|mp3|wav|m4a|png|jpe?g|webp|gif|zip|pdf|srt)(\?|$)/i.test(url);
    const href = direct ? downloadHref(url) : url;
    if (i === 0) {
      // The file the person clicked opens in a new tab, so the portal stays put
      open(href, true);
      return;
    }
    // Further files (Download all): browsers allow only one new tab per click,
    // so these download in place a second apart; a download doesn't leave the page
    setTimeout(() => open(href, !direct), i * 1000);
  });
}
