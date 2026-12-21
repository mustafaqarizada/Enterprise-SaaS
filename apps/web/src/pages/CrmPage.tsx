import { useState } from 'react';
import type { FormEvent } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import type { CrmContact, CrmSegment } from '@nexus/shared';
import { useSession } from '../auth/AuthProvider';
import { useCan } from '../auth/useCan';
import { FormError, SubmitButton, TextField, describeError } from '../auth/formParts';
import { EmptyPanel, ErrorPanel, LoadingRows } from '../components/ui/QueryStates';
import { ModalShell } from '../components/ui/SharedPrimitives';
import { SEGMENTS, STAGES, crmApi, usd } from '../lib/crmApi';
import type { ContactInput } from '../lib/crmApi';
import type { ToastType } from '../types';

const PAGE_SIZE = 20;
const SEGMENT_STYLE: Record<CrmSegment, string> = {
  ENTERPRISE: 'bg-primary/10 text-primary',
  LEAD: 'bg-amber-100 text-amber-800',
  PARTNER: 'bg-emerald-100 text-emerald-800',
  AT_RISK: 'bg-error-container text-on-error-container',
};
const segmentLabel = (s: CrmSegment) => SEGMENTS.find((x) => x.value === s)?.label ?? s;

const EMPTY_FORM: ContactInput = {
  name: '',
  title: '',
  company: '',
  email: '',
  phone: '',
  segment: 'LEAD',
  stage: 'Discovery',
  arr: 0,
};

const selectClass =
  'w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 text-body-md outline-none focus:border-primary focus:ring-2 focus:ring-primary/25';

export function CrmPage({
  onShowToast,
}: {
  onShowToast: (message: string, type?: ToastType) => void;
}) {
  const session = useSession();
  const canRead = useCan('crm:read');
  const canWrite = useCan('crm:write');
  const qc = useQueryClient();
  const tenantKey = session.activeTenantId;

  const [search, setSearch] = useState('');
  const [segment, setSegment] = useState('');
  const [offset, setOffset] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [form, setForm] = useState<{ editing: CrmContact | null } | null>(null);
  const [deleting, setDeleting] = useState<CrmContact | null>(null);

  const summary = useQuery({
    queryKey: ['crm', tenantKey, 'summary'],
    queryFn: crmApi.summary,
    enabled: canRead,
  });
  const list = useQuery({
    queryKey: ['crm', tenantKey, 'list', search, segment, offset],
    queryFn: () => crmApi.list({ search, segment, limit: PAGE_SIZE, offset }),
    placeholderData: keepPreviousData,
    enabled: canRead,
  });

  const refresh = () => void qc.invalidateQueries({ queryKey: ['crm', tenantKey] });
  const refreshAudit = () => void qc.invalidateQueries({ queryKey: ['audit'] });

  const remove = useMutation({
    mutationFn: (id: string) => crmApi.remove(id),
    onSuccess: (_d, id) => {
      onShowToast('Contact deleted', 'success');
      if (selectedId === id) setSelectedId(null);
      setDeleting(null);
      refresh();
      refreshAudit();
    },
    onError: (err) => onShowToast(describeError(err).message, 'error'),
  });

  if (!canRead) {
    return (
      <div className="space-y-2">
        <h1 className="text-headline-lg font-semibold">CRM</h1>
        <p role="alert" className="text-body-md text-on-surface-variant">
          You need the crm:read permission to see this page.
        </p>
      </div>
    );
  }

  const items = list.data?.items ?? [];
  const total = list.data?.total ?? 0;
  const s = summary.data;

  return (
    <div className="space-y-space-lg">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-headline-lg font-semibold">CRM</h1>
          <p className="text-body-sm text-on-surface-variant mt-1">
            Contacts, deals in progress and your team&apos;s notes, in one place.
          </p>
        </div>
        {canWrite ? (
          <button
            type="button"
            onClick={() => setForm({ editing: null })}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary text-on-primary px-4 py-2.5 text-label-md font-semibold hover:opacity-90 cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" /> Add contact
          </button>
        ) : null}
      </div>

      <dl className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          ['Contacts', s ? String(s.contacts) : '–'],
          ['Total ARR', s ? usd(s.totalArr) : '–'],
          ['Enterprise', s ? String(s.bySegment.ENTERPRISE) : '–'],
          ['At risk', s ? String(s.bySegment.AT_RISK) : '–'],
        ].map(([label, value]) => (
          <div
            key={label}
            className="bg-surface-container-lowest border border-surface-container rounded-2xl p-4"
          >
            <dt className="text-label-sm text-on-surface-variant">{label}</dt>
            <dd className="text-headline-md font-bold mt-1 tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="grid lg:grid-cols-[1fr_22rem] gap-space-lg items-start">
        <section
          aria-label="Contacts"
          className="bg-surface-container-lowest border border-surface-container rounded-2xl overflow-hidden"
        >
          <div className="flex flex-col sm:flex-row gap-2 p-3 border-b border-surface-container">
            <label className="relative flex-1">
              <span className="sr-only">Search contacts</span>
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
                placeholder="Search name, company or email"
                className="w-full rounded-xl border border-outline-variant bg-surface-container-lowest pl-9 pr-3 py-2 text-body-md outline-none focus:border-primary"
              />
            </label>
            <label>
              <span className="sr-only">Filter by segment</span>
              <select
                value={segment}
                onChange={(e) => {
                  setSegment(e.target.value);
                  setOffset(0);
                }}
                className={selectClass + ' !py-2'}
              >
                <option value="">All segments</option>
                {SEGMENTS.map((x) => (
                  <option key={x.value} value={x.value}>
                    {x.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {list.isPending ? (
            <LoadingRows />
          ) : list.isError ? (
            <ErrorPanel
              message={describeError(list.error).message}
              onRetry={() => list.refetch()}
            />
          ) : items.length === 0 ? (
            <EmptyPanel title={search || segment ? 'No matching contacts' : 'No contacts yet'}>
              {canWrite && !search && !segment ? 'Add your first contact to get started.' : null}
            </EmptyPanel>
          ) : (
            <table className="w-full text-left">
              <thead>
                <tr className="bg-surface-container-low text-label-sm text-on-surface-variant">
                  <th scope="col" className="px-4 py-2.5 font-medium">
                    Contact
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-medium hidden md:table-cell">
                    Segment
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-medium hidden md:table-cell">
                    Stage
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-medium text-right">
                    ARR
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((c) => (
                  <tr
                    key={c.id}
                    className={`border-t border-surface-container ${selectedId === c.id ? 'bg-primary/5' : ''}`}
                  >
                    <td className="px-4 py-2.5">
                      <button
                        type="button"
                        onClick={() => setSelectedId(c.id)}
                        aria-pressed={selectedId === c.id}
                        className="text-left cursor-pointer"
                      >
                        <span className="block text-body-md font-semibold">{c.name}</span>
                        <span className="block text-label-sm text-on-surface-variant">
                          {c.company}
                        </span>
                      </button>
                    </td>
                    <td className="px-4 py-2.5 hidden md:table-cell">
                      <span
                        className={`rounded-full px-2 py-0.5 text-label-sm font-semibold ${SEGMENT_STYLE[c.segment]}`}
                      >
                        {segmentLabel(c.segment)}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 hidden md:table-cell text-body-sm">{c.stage}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-body-md">
                      {usd(c.arr)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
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

        {selectedId ? (
          <ContactPanel
            key={selectedId}
            id={selectedId}
            canWrite={canWrite}
            onEdit={(c) => setForm({ editing: c })}
            onDelete={setDeleting}
            onShowToast={onShowToast}
          />
        ) : (
          <aside className="hidden lg:block rounded-2xl border border-dashed border-outline-variant p-6 text-body-sm text-on-surface-variant">
            Select a contact to see details and notes.
          </aside>
        )}
      </div>

      <ContactForm
        key={form?.editing?.id ?? 'new'}
        state={form}
        onClose={() => setForm(null)}
        onSaved={(c, created) => {
          setForm(null);
          setSelectedId(c.id);
          onShowToast(created ? 'Contact added' : 'Contact updated', 'success');
          refresh();
          void qc.invalidateQueries({ queryKey: ['crm', tenantKey, 'detail', c.id] });
          refreshAudit();
        }}
      />

      <ModalShell
        open={!!deleting}
        onClose={() => setDeleting(null)}
        title="Delete contact?"
        subtitle={`${deleting?.name ?? ''} and all their notes will be permanently deleted.`}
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
            Delete contact
          </SubmitButton>
        </div>
      </ModalShell>
    </div>
  );
}

function ContactPanel({
  id,
  canWrite,
  onEdit,
  onDelete,
  onShowToast,
}: {
  id: string;
  canWrite: boolean;
  onEdit: (c: CrmContact) => void;
  onDelete: (c: CrmContact) => void;
  onShowToast: (message: string, type?: ToastType) => void;
}) {
  const session = useSession();
  const qc = useQueryClient();
  const key = ['crm', session.activeTenantId, 'detail', id];
  const q = useQuery({ queryKey: key, queryFn: () => crmApi.get(id) });
  const [note, setNote] = useState('');

  const addNote = useMutation({
    mutationFn: (body: string) => crmApi.addNote(id, body),
    onSuccess: () => {
      setNote('');
      void qc.invalidateQueries({ queryKey: key });
    },
    onError: (err) => onShowToast(describeError(err).message, 'error'),
  });

  if (q.isPending) return <LoadingRows rows={4} />;
  if (q.isError)
    return <ErrorPanel message={describeError(q.error).message} onRetry={() => q.refetch()} />;
  const c = q.data;

  return (
    <aside
      aria-label={`Details for ${c.name}`}
      className="bg-surface-container-lowest border border-surface-container rounded-2xl p-5 space-y-4"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-headline-sm font-semibold break-words">{c.name}</h2>
          <p className="text-body-sm text-on-surface-variant break-words">
            {[c.title, c.company].filter(Boolean).join(' · ')}
          </p>
        </div>
        {canWrite ? (
          <div className="flex gap-1 shrink-0">
            <button
              type="button"
              aria-label="Edit contact"
              onClick={() => onEdit(c)}
              className="p-2 rounded-lg hover:bg-surface-container cursor-pointer"
            >
              <Pencil className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Delete contact"
              onClick={() => onDelete(c)}
              className="p-2 rounded-lg hover:bg-error-container text-error cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ) : null}
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-body-sm">
        {[
          ['Segment', segmentLabel(c.segment)],
          ['Stage', c.stage],
          ['ARR', usd(c.arr)],
          ['Owner', c.ownerName ?? 'Unassigned'],
          ['Email', c.email || '–'],
          ['Phone', c.phone || '–'],
        ].map(([k, v]) => (
          <div key={k} className="min-w-0">
            <dt className="text-label-sm text-on-surface-variant">{k}</dt>
            <dd className="font-medium break-words">{v}</dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="notes-heading" className="space-y-3">
        <h3 id="notes-heading" className="text-label-md font-semibold">
          Notes
        </h3>
        {canWrite ? (
          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              if (note.trim()) addNote.mutate(note.trim());
            }}
            className="space-y-2"
          >
            <label className="sr-only" htmlFor="note-input">
              Add a note
            </label>
            <textarea
              id="note-input"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={2000}
              rows={3}
              placeholder="Add a note for your team"
              className={selectClass}
            />
            <SubmitButton busy={addNote.isPending} disabled={!note.trim()}>
              Add note
            </SubmitButton>
          </form>
        ) : null}
        {c.notes.length === 0 ? (
          <p className="text-body-sm text-on-surface-variant">No notes yet.</p>
        ) : (
          <ul className="space-y-3">
            {c.notes.map((n) => (
              <li key={n.id} className="text-body-sm">
                <p className="whitespace-pre-wrap break-words">{n.body}</p>
                <p className="text-label-sm text-on-surface-variant mt-0.5">
                  {n.authorName ?? 'Former member'} ·{' '}
                  {new Date(n.createdAt).toLocaleString(undefined, {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </aside>
  );
}

function ContactForm({
  state,
  onClose,
  onSaved,
}: {
  state: { editing: CrmContact | null } | null;
  onClose: () => void;
  onSaved: (c: CrmContact, created: boolean) => void;
}) {
  const editing = state?.editing ?? null;
  const [values, setValues] = useState<ContactInput>(
    editing
      ? {
          name: editing.name,
          title: editing.title,
          company: editing.company,
          email: editing.email,
          phone: editing.phone,
          segment: editing.segment,
          stage: editing.stage,
          arr: editing.arr,
        }
      : EMPTY_FORM,
  );
  const [error, setError] = useState<{ message: string; fields: Record<string, string> } | null>(
    null,
  );
  const set = <K extends keyof ContactInput>(k: K, v: ContactInput[K]) =>
    setValues((prev) => ({ ...prev, [k]: v }));

  const save = useMutation({
    mutationFn: () => (editing ? crmApi.update(editing.id, values) : crmApi.create(values)),
    onSuccess: (c) => onSaved(c, !editing),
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
      title={editing ? 'Edit contact' : 'Add contact'}
      maxWidth="max-w-lg"
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error && Object.keys(error.fields).length === 0 ? (
          <FormError message={error.message} />
        ) : null}
        <div className="grid sm:grid-cols-2 gap-4">
          <TextField
            label="Name"
            value={values.name}
            onChange={(e) => set('name', e.target.value)}
            error={error?.fields.name}
            required
          />
          <TextField
            label="Company"
            value={values.company}
            onChange={(e) => set('company', e.target.value)}
            error={error?.fields.company}
            required
          />
          <TextField
            label="Job title"
            value={values.title}
            onChange={(e) => set('title', e.target.value)}
          />
          <TextField
            label="Email"
            type="email"
            value={values.email}
            onChange={(e) => set('email', e.target.value)}
            error={error?.fields.email}
          />
          <TextField
            label="Phone"
            value={values.phone}
            onChange={(e) => set('phone', e.target.value)}
          />
          <TextField
            label="ARR (USD)"
            type="number"
            min={0}
            value={String(values.arr)}
            onChange={(e) => set('arr', Math.max(0, Math.floor(Number(e.target.value) || 0)))}
            error={error?.fields.arr}
          />
          <label className="block">
            <span className="block text-label-md font-semibold mb-1.5">Segment</span>
            <select
              value={values.segment}
              onChange={(e) => set('segment', e.target.value as CrmSegment)}
              className={selectClass}
            >
              {SEGMENTS.map((x) => (
                <option key={x.value} value={x.value}>
                  {x.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="block text-label-md font-semibold mb-1.5">Stage</span>
            <select
              value={values.stage}
              onChange={(e) => set('stage', e.target.value)}
              className={selectClass}
            >
              {STAGES.map((x) => (
                <option key={x} value={x}>
                  {x}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-label-md font-semibold hover:bg-surface-container cursor-pointer"
          >
            Cancel
          </button>
          <SubmitButton
            busy={save.isPending}
            disabled={values.name.trim().length < 2 || !values.company.trim()}
          >
            {editing ? 'Save changes' : 'Add contact'}
          </SubmitButton>
        </div>
      </form>
    </ModalShell>
  );
}
