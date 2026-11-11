import React from 'react';
import type { IconDefinition } from '@bradleyhodges/sfsymbols-types';
import {
  sfPencil,
  sfSquareAndPencil,
  sfTrash,
  sfCheckmark,
  sfPlus,
  sfXmark,
  sfArrowDownToLine,
  sfArrowUpToLine,
  sfSquareAndArrowUp,
  sfSquareAndArrowDown,
  sfArrowRightToLine,
  sfArrowUpRight,
  sfDocumentOnDocument,
  sfLink,
  sfEye,
} from '@bradleyhodges/sfsymbols';

/**
 * Cleaner line icons for everyday actions (edit, save, delete, download,
 * upload, copy, add, close, open). SFIcon swaps these in automatically, so
 * every screen updates without touching each button. Inline SVG: no extra
 * download, nothing to load.
 */
type Lines = React.ReactNode;

const L = (d: string) => <path d={d} />;

const ACTION_LINES = new Map<IconDefinition, Lines>([
  // pencil
  [sfPencil, <>{L('M14.5 5.5l4 4')}{L('M4 20l1-4.6L15.8 4.6a1.9 1.9 0 0 1 2.7 0l.9.9a1.9 1.9 0 0 1 0 2.7L8.6 19 4 20z')}</>],
  [sfSquareAndPencil, <>{L('M14.5 5.5l4 4')}{L('M4 20l1-4.6L15.8 4.6a1.9 1.9 0 0 1 2.7 0l.9.9a1.9 1.9 0 0 1 0 2.7L8.6 19 4 20z')}</>],
  // bin
  [sfTrash, <>{L('M4.5 7h15')}{L('M9.5 7V5.2c0-.7.5-1.2 1.2-1.2h2.6c.7 0 1.2.5 1.2 1.2V7')}{L('M6.5 7l.8 11.3c.1 1 .9 1.7 1.9 1.7h5.6c1 0 1.8-.7 1.9-1.7L17.5 7')}{L('M10.2 11v5M13.8 11v5')}</>],
  // tick
  [sfCheckmark, L('M5 12.5l4.3 4.3L19 7.2')],
  // plus / close
  [sfPlus, L('M12 5v14M5 12h14')],
  [sfXmark, L('M6.5 6.5l11 11M17.5 6.5l-11 11')],
  // download: arrow into a tray
  [sfArrowDownToLine, <>{L('M12 4v10.5')}{L('M7.8 10.6L12 14.8l4.2-4.2')}{L('M4.5 15.5v2.3c0 1.2 1 2.2 2.2 2.2h10.6c1.2 0 2.2-1 2.2-2.2v-2.3')}</>],
  [sfSquareAndArrowDown, <>{L('M12 4v10.5')}{L('M7.8 10.6L12 14.8l4.2-4.2')}{L('M4.5 15.5v2.3c0 1.2 1 2.2 2.2 2.2h10.6c1.2 0 2.2-1 2.2-2.2v-2.3')}</>],
  // upload / save-out: arrow out of a tray
  [sfArrowUpToLine, <>{L('M12 14.5V4')}{L('M7.8 8.2L12 4l4.2 4.2')}{L('M4.5 15.5v2.3c0 1.2 1 2.2 2.2 2.2h10.6c1.2 0 2.2-1 2.2-2.2v-2.3')}</>],
  [sfSquareAndArrowUp, <>{L('M12 14.5V4')}{L('M7.8 8.2L12 4l4.2 4.2')}{L('M4.5 15.5v2.3c0 1.2 1 2.2 2.2 2.2h10.6c1.2 0 2.2-1 2.2-2.2v-2.3')}</>],
  // sign out: door + short arrow (replaces the long arrow-to-line)
  [sfArrowRightToLine, <>{L('M14 4.5h3.3c1.2 0 2.2 1 2.2 2.2v10.6c0 1.2-1 2.2-2.2 2.2H14')}{L('M10 8.5L6.5 12l3.5 3.5')}{L('M6.8 12H15')}</>],
  // open elsewhere: short arrow out of a box
  [sfArrowUpRight, <>{L('M13.5 4.5h6v6')}{L('M19.5 4.5L11 13')}{L('M17 14.5v3.3c0 1.2-1 2.2-2.2 2.2H6.7c-1.2 0-2.2-1-2.2-2.2V9.2C4.5 8 5.5 7 6.7 7H10')}</>],
  // copy
  [sfDocumentOnDocument, <><rect x="8.5" y="8.5" width="11" height="11" rx="2.2" />{L('M15.5 8.5V6.7c0-1.2-1-2.2-2.2-2.2H6.7c-1.2 0-2.2 1-2.2 2.2v6.6c0 1.2 1 2.2 2.2 2.2h1.8')}</>],
  // link
  [sfLink, <>{L('M10 14a4 4 0 0 0 5.7 0l2.6-2.6a4 4 0 0 0-5.7-5.7l-1 1')}{L('M14 10a4 4 0 0 0-5.7 0l-2.6 2.6a4 4 0 0 0 5.7 5.7l1-1')}</>],
  // view
  [sfEye, <>{L('M2.8 12s3.4-6.5 9.2-6.5 9.2 6.5 9.2 6.5-3.4 6.5-9.2 6.5S2.8 12 2.8 12z')}<circle cx="12" cy="12" r="2.8" /></>],
]);

/** The line version of an action icon, or null to keep the original symbol. */
export function actionLines(icon: IconDefinition): Lines | null {
  return ACTION_LINES.get(icon) ?? null;
}
