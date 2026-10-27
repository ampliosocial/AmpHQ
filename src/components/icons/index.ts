export * from './SFIcon';
export type { IconDefinition } from '@bradleyhodges/sfsymbols-types';
export * from '@bradleyhodges/sfsymbols';

// Convenient Apple SF Symbols Aliases for naming variations
import {
  sfDocumentOnDocument,
  sfICircle,
  sfICircleFill,
  sfDocument,
  sfNumbers,
  sfGrid,
} from '@bradleyhodges/sfsymbols';

export const sfDocOnDoc = sfDocumentOnDocument;
export const sfInfoCircle = sfICircle;
export const sfInfoCircleFill = sfICircleFill;
export const sfNoteText = sfDocument;
export const sfNumber = sfNumbers;
export const sfTablecells = sfGrid;
export const sfCircleGrid2x2 = sfGrid;
