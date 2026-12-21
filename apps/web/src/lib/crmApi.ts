import type {
  CrmContact,
  CrmContactDetail,
  CrmNote,
  CrmSegment,
  CrmSummary,
  Paginated,
} from '@nexus/shared';
import { apiFetch } from './apiClient';

export const SEGMENTS: { value: CrmSegment; label: string }[] = [
  { value: 'ENTERPRISE', label: 'Enterprise' },
  { value: 'LEAD', label: 'Lead' },
  { value: 'PARTNER', label: 'Partner' },
  { value: 'AT_RISK', label: 'At risk' },
];
export const STAGES = [
  'Discovery',
  'Qualification',
  'Security Review',
  'Negotiation',
  'Closed Won',
  'Closed Lost',
] as const;

export interface ContactInput {
  name: string;
  title: string;
  company: string;
  email: string;
  phone: string;
  segment: CrmSegment;
  stage: string;
  arr: number;
}

export const crmApi = {
  summary: () => apiFetch<CrmSummary>('/crm/summary'),
  list: (p: { search?: string; segment?: string; limit: number; offset: number }) => {
    const sp = new URLSearchParams({ limit: String(p.limit), offset: String(p.offset) });
    if (p.search) sp.set('search', p.search);
    if (p.segment) sp.set('segment', p.segment);
    return apiFetch<Paginated<CrmContact>>(`/crm/contacts?${sp}`);
  },
  get: (id: string) => apiFetch<CrmContactDetail>(`/crm/contacts/${id}`),
  create: (body: ContactInput) => apiFetch<CrmContact>('/crm/contacts', { body }),
  update: (id: string, body: Partial<ContactInput>) =>
    apiFetch<CrmContact>(`/crm/contacts/${id}`, { method: 'PATCH', body }),
  remove: (id: string) => apiFetch<void>(`/crm/contacts/${id}`, { method: 'DELETE' }),
  addNote: (id: string, body: string) =>
    apiFetch<CrmNote>(`/crm/contacts/${id}/notes`, { body: { body } }),
};

export const usd = (n: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(n);
