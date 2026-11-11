/**
 * Google Drive link helpers for the client portal.
 * Files must be shared as "Anyone with the link – Viewer" for these to work
 * without the client signing in to Google.
 */

/** The file id in a Drive file link, or '' (folders and other sites return ''). */
export function driveFileId(url: string | undefined | null): string {
  if (!url) return '';
  const u = url.trim();
  if (!/drive\.google\.com|docs\.google\.com/i.test(u)) return '';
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

/** Direct download of a Drive file. */
export const driveDownloadUrl = (id: string) => `https://drive.google.com/uc?export=download&id=${id}`;
