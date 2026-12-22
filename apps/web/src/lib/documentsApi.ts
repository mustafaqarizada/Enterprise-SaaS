import type {
  DocumentCategory,
  DocumentDetail,
  DocumentStatus,
  DocumentSummary,
  Paginated,
} from '@nexus/shared';
import { apiFetch } from './apiClient';

export const DOCUMENT_CATEGORIES: { value: DocumentCategory; label: string }[] = [
  { value: 'POLICY', label: 'Policy' },
  { value: 'CONTRACT', label: 'Contract' },
  { value: 'REPORT', label: 'Report' },
  { value: 'NOTES', label: 'Notes' },
  { value: 'OTHER', label: 'Other' },
];
export const DOCUMENT_STATUSES: { value: DocumentStatus; label: string }[] = [
  { value: 'DRAFT', label: 'Draft' },
  { value: 'PUBLISHED', label: 'Published' },
  { value: 'ARCHIVED', label: 'Archived' },
];
export const MAX_BODY = 100_000;

export interface DocumentInput {
  title: string;
  category: DocumentCategory;
  status: DocumentStatus;
  body: string;
}

export const documentsApi = {
  list: (p: {
    search?: string;
    category?: string;
    status?: string;
    limit: number;
    offset: number;
  }) => {
    const sp = new URLSearchParams({ limit: String(p.limit), offset: String(p.offset) });
    if (p.search) sp.set('search', p.search);
    if (p.category) sp.set('category', p.category);
    if (p.status) sp.set('status', p.status);
    return apiFetch<Paginated<DocumentSummary>>(`/documents?${sp}`);
  },
  get: (id: string) => apiFetch<DocumentDetail>(`/documents/${id}`),
  create: (body: DocumentInput) => apiFetch<DocumentDetail>('/documents', { body }),
  update: (id: string, body: Partial<DocumentInput>) =>
    apiFetch<DocumentDetail>(`/documents/${id}`, { method: 'PATCH', body }),
  remove: (id: string) => apiFetch<void>(`/documents/${id}`, { method: 'DELETE' }),
};
