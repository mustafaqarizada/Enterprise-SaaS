import type { CrmSegment } from '@nexus/shared';

// `satisfies` keeps these lists in step with the shared CrmSegment type.
export const CRM_SEGMENTS = [
  'ENTERPRISE',
  'LEAD',
  'PARTNER',
  'AT_RISK',
] as const satisfies readonly CrmSegment[];
export const CRM_STAGES = [
  'Discovery',
  'Qualification',
  'Security Review',
  'Negotiation',
  'Closed Won',
  'Closed Lost',
] as const;
