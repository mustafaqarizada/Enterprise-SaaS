import { useState } from 'react';
import type { FormEvent } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import type {
  DocumentCategory,
  DocumentDetail,
  DocumentStatus,
  DocumentSummary,
} from '@nexus/shared';
import { useSession } from '../auth/AuthProvider';
import { useCan } from '../auth/useCan';
import { FormError, SubmitButton, TextField, describeError } from '../auth/formParts';
import { EmptyPanel, ErrorPanel, LoadingRows } from '../components/ui/QueryStates';
import { ModalShell } from '../components/ui/SharedPrimitives';
import {
  DOCUMENT_CATEGORIES,
  DOCUMENT_STATUSES,
  MAX_BODY,
  documentsApi,
} from '../lib/documentsApi';
import type { DocumentInput } from '../lib/documentsApi';
import type { ToastType } from '../types';

type Toast = (message: string, type?: ToastType) => void;
const PAGE_SIZE = 20;

const fieldClass =
  'w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 text-body-md outline-none focus:border-primary focus:ring-2 focus:ring-primary/25';
const STATUS_STYLE: Record<DocumentStatus, string> = {
  DRAFT: 'bg-amber-100 text-amber-800',
  PUBLISHED: 'bg-emerald-100 text-emerald-800',
  ARCHIVED: 'bg-surface-container text-on-surface-variant',
};
const label = <T extends string>(list: { value: T; label: string }[], v: T) =>
  list.find((x) => x.value === v)?.label ?? v;
const when = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

export function DocumentsPage({ onShowToast }: { onShowToast: Toast }) {
  const session = useSession();
  const canRead = useCan('documents:read');
  const canWrite = useCan('documents:write');
  const qc = useQueryClient();
  const tenantKey = session.activeTenantId;

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [offset, setOffset] = useState(0);
  const [openId, setOpenId] = useState<string | null>(null);
  const [form, setForm] = useState<{ editing: DocumentDetail | null } | null>(null);
  const [deleting, setDeleting] = useState<DocumentSummary | null>(null);

  const list = useQuery({
    queryKey: ['documents', tenantKey, 'list', search, category, status, offset],
    queryFn: () => documentsApi.list({ search, category, status, limit: PAGE_SIZE, offset }),
    placeholderData: keepPreviousData,
    enabled: canRead,
  });
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['documents', tenantKey] });
    void qc.invalidateQueries({ queryKey: ['audit'] });
  };
  const remove = useMutation({
    mutationFn: (id: string) => documentsApi.remove(id),
    onSuccess: (_d, id) => {
      onShowToast('Document deleted', 'success');
      if (openId === id) setOpenId(null);
      setDeleting(null);
      refresh();
    },
    onError: (err) => onShowToast(describeError(err).message, 'error'),
  });

  if (!canRead) {
    return (
      <div className="space-y-2">
        <h1 className="text-headline-lg font-semibold">Documents</h1>
        <p role="alert" className="text-body-md text-on-surface-variant">
          You need the documents:read permission to see this page.
        </p>
      </div>
    );
  }

  const items = list.data?.items ?? [];
  const total = list.data?.total ?? 0;

  return (
    <div className="space-y-space-lg">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-headline-lg font-semibold">Documents</h1>
          <p className="text-body-sm text-on-surface-variant mt-1">
            Policies, contracts, reports and notes your team can find in one place. Text documents
            for now; file uploads come with cloud storage.
          </p>
        </div>
        {canWrite ? (
          <button
            type="button"
            onClick={() => setForm({ editing: null })}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary text-on-primary px-4 py-2.5 text-label-md font-semibold hover:opacity-90 cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" /> New document
          </button>
        ) : null}
      </div>

      <section
        aria-label="Documents list"
        className="bg-surface-container-lowest border border-surface-container rounded-2xl overflow-hidden"
      >
        <div className="flex flex-col sm:flex-row gap-2 p-3 border-b border-surface-container">
          <label className="relative flex-1">
            <span className="sr-only">Search documents</span>
            <Search
              className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setOffset(0);
              }}
              placeholder="Search by title"
              className="w-full rounded-xl border border-outline-variant bg-surface-container-lowest pl-9 pr-3 py-2 text-body-md outline-none focus:border-primary"
            />
          </label>
          <label>
            <span className="sr-only">Filter by category</span>
            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setOffset(0);
              }}
              className={fieldClass + ' !py-2'}
            >
              <option value="">All categories</option>
              {DOCUMENT_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="sr-only">Filter by status</span>
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setOffset(0);
              }}
              className={fieldClass + ' !py-2'}
            >
              <option value="">Active documents</option>
              {DOCUMENT_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label} only
                </option>
              ))}
            </select>
          </label>
        </div>

        {list.isPending ? (
          <LoadingRows />
        ) : list.isError ? (
          <ErrorPanel message={describeError(list.error).message} onRetry={() => list.refetch()} />
        ) : items.length === 0 ? (
          <EmptyPanel
            title={search || category || status ? 'No matching documents' : 'No documents yet'}
          >
            {canWrite && !search && !category && !status ? 'Write your first document.' : null}
          </EmptyPanel>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-surface-container-low text-label-sm text-on-surface-variant">
                  <th scope="col" className="px-4 py-2.5 font-medium">
                    Title
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-medium hidden md:table-cell">
                    Category
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-medium">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-medium hidden md:table-cell">
                    Updated
                  </th>
                  {canWrite ? (
                    <th scope="col" className="px-4 py-2.5 font-medium text-right">
                      <span className="sr-only">Actions</span>
                    </th>
                  ) : null}
                </tr>
              </thead>
              <tbody>
                {items.map((d) => (
                  <tr key={d.id} className="border-t border-surface-container">
                    <td className="px-4 py-2.5">
                      <button
                        type="button"
                        onClick={() => setOpenId(d.id)}
                        className="text-left cursor-pointer"
                      >
                        <span className="block text-body-md font-semibold hover:underline">
                          {d.title}
                        </span>
                        <span className="block text-label-sm text-on-surface-variant">
                          {d.authorName ?? 'Former member'}
                        </span>
                      </button>
                    </td>
                    <td className="px-4 py-2.5 hidden md:table-cell text-body-sm">
                      {label(DOCUMENT_CATEGORIES, d.category)}
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-label-sm font-semibold ${STATUS_STYLE[d.status]}`}
                      >
                        {label(DOCUMENT_STATUSES, d.status)}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 hidden md:table-cell text-body-sm">
                      {when(d.updatedAt)}
                    </td>
                    {canWrite ? (
                      <td className="px-4 py-2.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          aria-label={`Delete ${d.title}`}
                          onClick={() => setDeleting(d)}
                          className="p-2 rounded-lg hover:bg-error-container text-error cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {total > PAGE_SIZE ? (
          <nav
            aria-label="Pagination"
            className="flex items-center justify-between p-3 border-t border-surface-container text-label-md"
          >
            <span>
              {offset + 1}–{Math.min(offset + PAGE_SIZE, total)} of {total}
            </span>
            <span className="flex gap-1">
              <button
                type="button"
                aria-label="Previous page"
                disabled={offset === 0}
                onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
                className="p-1.5 rounded-lg hover:bg-surface-container disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Next page"
                disabled={offset + PAGE_SIZE >= total}
                onClick={() => setOffset(offset + PAGE_SIZE)}
                className="p-1.5 rounded-lg hover:bg-surface-container disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </span>
          </nav>
        ) : null}
      </section>

      <DocumentReader
        id={openId}
        tenantKey={tenantKey}
        canWrite={canWrite}
        onClose={() => setOpenId(null)}
        onEdit={(doc) => {
          setOpenId(null);
          setForm({ editing: doc });
        }}
      />

      <DocumentForm
        key={form?.editing?.id ?? 'new'}
        state={form}
        onClose={() => setForm(null)}
        onSaved={(doc, created) => {
          setForm(null);
          onShowToast(created ? 'Document created' : 'Document saved', 'success');
          void qc.invalidateQueries({ queryKey: ['documents', tenantKey, 'detail', doc.id] });
          refresh();
        }}
      />

      <ModalShell
        open={!!deleting}
        onClose={() => setDeleting(null)}
        title="Delete document?"
        subtitle={`${deleting?.title ?? ''} will be permanently deleted. To keep it but hide it, archive it instead.`}
        maxWidth="max-w-md"
      >
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => setDeleting(null)}
            className="px-4 py-2 rounded-xl text-label-md font-semibold hover:bg-surface-container cursor-pointer"
          >
            Cancel
          </button>
          <SubmitButton
            type="button"
            variant="danger"
            busy={remove.isPending}
            onClick={() => deleting && remove.mutate(deleting.id)}
          >
            Delete document
          </SubmitButton>
        </div>
      </ModalShell>
    </div>
  );
}

function DocumentReader({
  id,
  tenantKey,
  canWrite,
  onClose,
  onEdit,
}: {
  id: string | null;
  tenantKey: string | null;
  canWrite: boolean;
  onClose: () => void;
  onEdit: (doc: DocumentDetail) => void;
}) {
  const q = useQuery({
    queryKey: ['documents', tenantKey, 'detail', id],
    queryFn: () => documentsApi.get(id as string),
    enabled: !!id,
  });
  const doc = q.data;

  return (
    <ModalShell
      open={!!id}
      onClose={onClose}
      title={doc?.title ?? 'Document'}
      subtitle={
        doc
          ? `${label(DOCUMENT_CATEGORIES, doc.category)} · ${label(DOCUMENT_STATUSES, doc.status)} · updated ${when(doc.updatedAt)}`
          : undefined
      }
      maxWidth="max-w-3xl"
    >
      {q.isPending ? (
        <LoadingRows rows={4} />
      ) : q.isError ? (
        <ErrorPanel message={describeError(q.error).message} onRetry={() => q.refetch()} />
      ) : (
        <div className="space-y-4">
          {/* Plain text only: rendered as text, never as HTML. */}
          <div className="max-h-[60vh] overflow-y-auto whitespace-pre-wrap break-words text-body-md">
            {doc?.body || <span className="text-on-surface-variant">This document is empty.</span>}
          </div>
          {canWrite && doc ? (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => onEdit(doc)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary text-on-primary px-4 py-2 text-label-md font-semibold hover:opacity-90 cursor-pointer"
              >
                <Pencil className="w-4 h-4" aria-hidden="true" /> Edit
              </button>
            </div>
          ) : null}
        </div>
      )}
    </ModalShell>
  );
}

function DocumentForm({
  state,
  onClose,
  onSaved,
}: {
  state: { editing: DocumentDetail | null } | null;
  onClose: () => void;
  onSaved: (doc: DocumentDetail, created: boolean) => void;
}) {
  const editing = state?.editing ?? null;
  const [values, setValues] = useState<DocumentInput>({
    title: editing?.title ?? '',
    category: editing?.category ?? 'NOTES',
    status: editing?.status ?? 'DRAFT',
    body: editing?.body ?? '',
  });
  const [error, setError] = useState<{ message: string; fields: Record<string, string> } | null>(
    null,
  );

  const save = useMutation({
    mutationFn: () =>
      editing ? documentsApi.update(editing.id, values) : documentsApi.create(values),
    onSuccess: (doc) => onSaved(doc, !editing),
    onError: (err) => setError(describeError(err)),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    save.mutate();
  };

  return (
    <ModalShell
      open={!!state}
      onClose={onClose}
      title={editing ? 'Edit document' : 'New document'}
      maxWidth="max-w-3xl"
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error && Object.keys(error.fields).length === 0 ? (
          <FormError message={error.message} />
        ) : null}
        <TextField
          label="Title"
          value={values.title}
          onChange={(e) => setValues({ ...values, title: e.target.value })}
          error={error?.fields.title}
          maxLength={200}
          required
        />
        <div className="grid sm:grid-cols-2 gap-4">
          <label className="block">
            <span className="block text-label-md font-semibold mb-1.5">Category</span>
            <select
              value={values.category}
              onChange={(e) =>
                setValues({ ...values, category: e.target.value as DocumentCategory })
              }
              className={fieldClass}
            >
              {DOCUMENT_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="block text-label-md font-semibold mb-1.5">Status</span>
            <select
              value={values.status}
              onChange={(e) => setValues({ ...values, status: e.target.value as DocumentStatus })}
              className={fieldClass}
            >
              {DOCUMENT_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="block">
          <span className="block text-label-md font-semibold mb-1.5">Text</span>
          <textarea
            rows={12}
            maxLength={MAX_BODY}
            value={values.body}
            onChange={(e) => setValues({ ...values, body: e.target.value })}
            className={fieldClass + ' font-mono-data'}
          />
          <span className="block mt-1 text-label-sm text-on-surface-variant">
            {values.body.length.toLocaleString()} / {MAX_BODY.toLocaleString()} characters
          </span>
        </label>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-label-md font-semibold hover:bg-surface-container cursor-pointer"
          >
            Cancel
          </button>
          <SubmitButton busy={save.isPending} disabled={values.title.trim().length < 2}>
            {editing ? 'Save changes' : 'Create document'}
          </SubmitButton>
        </div>
      </form>
    </ModalShell>
  );
}
