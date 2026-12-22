import type { DocumentCategory, DocumentStatus } from '@nexus/shared';

// `satisfies` keeps these lists in step with the shared types.
export const DOCUMENT_CATEGORIES = [
  'POLICY',
  'CONTRACT',
  'REPORT',
  'NOTES',
  'OTHER',
] as const satisfies readonly DocumentCategory[];
export const DOCUMENT_STATUSES = [
  'DRAFT',
  'PUBLISHED',
  'ARCHIVED',
] as const satisfies readonly DocumentStatus[];
/** Characters. Matches the database CHECK constraint (200,000) with room to grow. */
export const MAX_BODY = 100_000;
