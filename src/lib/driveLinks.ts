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
 * Start downloads without leaving the page. Each one runs in a hidden frame,
 * a moment apart, so the browser doesn't block the second and later ones.
 * Folder links (and other pages) open in a new tab instead.
 */
export function startDownloads(urls: string[]) {
  urls.filter(Boolean).forEach((url, i) => {
    if (isDriveFolder(url) || (!driveFileId(url) && !/\.\w{2,5}(\?|$)/.test(url))) {
      window.open(url, '_blank', 'noopener');
      return;
    }
    setTimeout(() => {
      const frame = document.createElement('iframe');
      frame.style.display = 'none';
      frame.src = downloadHref(url);
      document.body.appendChild(frame);
      setTimeout(() => frame.remove(), 120000);
    }, i * 800);
  });
}
