import { useState } from 'react';
import type { FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Lock, Plus, Trash2, Users } from 'lucide-react';
import type { PermissionInfo, RoleDetail } from '@nexus/shared';
import { useSession } from '../auth/AuthProvider';
import { useCan } from '../auth/useCan';
import { FormError, SubmitButton, TextField, describeError } from '../auth/formParts';
import { ModalShell } from '../components/ui/SharedPrimitives';
import { EmptyPanel, ErrorPanel, LoadingRows } from '../components/ui/QueryStates';
import { teamApi } from '../lib/teamApi';
import type { ToastType } from '../types';

export function RolesRbacPage({
  onShowToast,
}: {
  onShowToast: (message: string, type?: ToastType) => void;
}) {
  const session = useSession();
  const canWrite = useCan('roles:write');
  const qc = useQueryClient();
  const key = ['role-details', session.activeTenantId];

  const roles = useQuery({ queryKey: key, queryFn: teamApi.roleDetails });
  const catalog = useQuery({
    queryKey: ['permission-catalog'],
    queryFn: teamApi.permissionCatalog,
    staleTime: Infinity,
  });

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState<RoleDetail | 'new' | null>(null);
  const [deleting, setDeleting] = useState<RoleDetail | null>(null);

  const selected = roles.data?.find((r) => r.id === selectedId) ?? roles.data?.[0];

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: key });
    void qc.invalidateQueries({ queryKey: ['roles', session.activeTenantId] });
  };
  const del = useMutation({
    mutationFn: (id: string) => teamApi.deleteRole(id),
    onSuccess: () => {
      onShowToast('Role deleted', 'info');
      setDeleting(null);
      setSelectedId(null);
      refresh();
    },
    onError: (err) => {
      onShowToast(describeError(err).message, 'error');
      setDeleting(null);
    },
  });

  return (
    <div className="space-y-space-lg">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-headline-lg font-semibold">Roles &amp; permissions</h1>
          <p className="text-body-sm text-on-surface-variant mt-1">
            What each role can do. You can only give a role access that you hold yourself.
          </p>
        </div>
        {canWrite && (
          <button
            type="button"
            onClick={() => setEditing('new')}
            className="h-9 px-4 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-label-sm font-semibold flex items-center gap-1.5 cursor-pointer self-start"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            New role
          </button>
        )}
      </div>

      {roles.isPending ? (
        <LoadingRows />
      ) : roles.isError ? (
        <ErrorPanel
          message={describeError(roles.error).message}
          onRetry={() => void roles.refetch()}
        />
      ) : roles.data.length === 0 ? (
        <EmptyPanel title="No roles" />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-space-lg items-start">
          <ul aria-label="Roles" className="space-y-2">
            {roles.data.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  aria-current={selected?.id === r.id}
                  onClick={() => setSelectedId(r.id)}
                  className={`w-full text-left rounded-xl border px-4 py-3 cursor-pointer transition-colors ${
                    selected?.id === r.id
                      ? 'border-primary bg-primary-fixed/40'
                      : 'border-surface-container bg-surface-container-lowest hover:bg-surface-container-low'
                  }`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-label-md font-semibold flex items-center gap-1.5">
                      {r.name}
                      {r.isSystem && (
                        <Lock
                          className="w-3 h-3 text-on-surface-variant"
                          aria-label="Built-in role"
                        />
                      )}
                    </span>
                    <span className="text-label-sm text-on-surface-variant flex items-center gap-1">
                      <Users className="w-3 h-3" aria-hidden="true" />
                      {r.memberCount}
                    </span>
                  </span>
                  <span className="block text-label-sm text-on-surface-variant mt-0.5 line-clamp-1">
                    {r.description || 'No description'}
                  </span>
                </button>
              </li>
            ))}
          </ul>

          {selected && (
            <section
              aria-label={`${selected.name} permissions`}
              className="bg-surface-container-lowest rounded-xl border border-surface-container/70 p-5 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-headline-md">{selected.name}</h2>
                  <p className="text-body-md text-on-surface-variant mt-0.5">
                    {selected.description || 'No description'}
                  </p>
                  {selected.isSystem && (
                    <p className="text-label-sm text-on-surface-variant mt-2">
                      Built-in role: it cannot be edited or deleted.
                    </p>
                  )}
                </div>
                {canWrite && !selected.isSystem && (
                  <div className="flex gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setEditing(selected)}
                      className="px-3 py-1.5 rounded-lg border border-outline-variant text-label-sm font-semibold hover:bg-surface-container-low cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${selected.name}`}
                      onClick={() => setDeleting(selected)}
                      className="p-1.5 rounded-lg text-error hover:bg-error-container/50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>

              {selected.permissions.includes('*') ? (
                <p className="rounded-xl bg-primary-fixed/50 px-4 py-3 text-body-md">
                  Full access to everything in this organization, including features added later.
                </p>
              ) : (
                <PermissionList catalog={catalog.data ?? []} granted={selected.permissions} />
              )}
            </section>
          )}
        </div>
      )}

      {editing && (
        <RoleDialog
          role={editing === 'new' ? null : editing}
          catalog={catalog.data ?? []}
          myPermissions={session.permissions}
          onClose={() => setEditing(null)}
          onSaved={(role) => {
            setEditing(null);
            setSelectedId(role.id);
            onShowToast(editing === 'new' ? 'Role created' : 'Role updated', 'success');
            refresh();
          }}
        />
      )}

      <ModalShell
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="Delete role?"
        subtitle={
          deleting
            ? `The “${deleting.name}” role will be removed. This cannot be undone.`
            : undefined
        }
        maxWidth="max-w-md"
      >
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => setDeleting(null)}
            className="px-4 py-2 rounded-xl border border-outline-variant text-label-md font-semibold cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={del.isPending}
            onClick={() => deleting && del.mutate(deleting.id)}
            className="px-4 py-2 rounded-xl bg-error text-on-error text-label-md font-semibold cursor-pointer disabled:opacity-60"
          >
            Delete
          </button>
        </div>
      </ModalShell>
    </div>
  );
}

function groupBy(catalog: PermissionInfo[]) {
  const groups = new Map<string, PermissionInfo[]>();
  for (const p of catalog) groups.set(p.group, [...(groups.get(p.group) ?? []), p]);
  return [...groups.entries()];
}

function PermissionList({ catalog, granted }: { catalog: PermissionInfo[]; granted: string[] }) {
  return (
    <div className="space-y-3">
      {groupBy(catalog).map(([group, perms]) => (
        <div key={group}>
          <h3 className="text-label-sm font-semibold text-on-surface-variant uppercase tracking-wider mb-1">
            {group}
          </h3>
          <ul className="space-y-1">
            {perms.map((p) => {
              const has = granted.includes(p.key);
              return (
                <li
                  key={p.key}
                  className={`flex items-center gap-2 text-body-md ${has ? '' : 'text-on-surface-variant/60'}`}
                >
                  <span aria-hidden="true">{has ? '✓' : '–'}</span>
                  <span>{p.label}</span>
                  <span className="sr-only">{has ? '(allowed)' : '(not allowed)'}</span>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

function RoleDialog({
  role,
  catalog,
  myPermissions,
  onClose,
  onSaved,
}: {
  role: RoleDetail | null;
  catalog: PermissionInfo[];
  myPermissions: string[];
  onClose: () => void;
  onSaved: (role: RoleDetail) => void;
}) {
  const [name, setName] = useState(role?.name ?? '');
  const [description, setDescription] = useState(role?.description ?? '');
  const [perms, setPerms] = useState<Set<string>>(new Set(role?.permissions ?? []));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const iHold = (k: string) => myPermissions.includes('*') || myPermissions.includes(k);
  const toggle = (k: string) =>
    setPerms((prev) => {
      const next = new Set(prev);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const body = { name: name.trim(), description: description.trim(), permissions: [...perms] };
      onSaved(role ? await teamApi.updateRole(role.id, body) : await teamApi.createRole(body));
    } catch (err) {
      setError(describeError(err).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <ModalShell
      open
      onClose={onClose}
      title={role ? `Edit ${role.name}` : 'New role'}
      maxWidth="max-w-lg"
    >
      <form onSubmit={(e) => void submit(e)} className="space-y-4" noValidate>
        <FormError message={error} />
        <TextField
          label="Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          autoFocus
        />
        <TextField
          label="Description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        <fieldset className="space-y-3">
          <legend className="text-label-md font-semibold mb-1">Permissions</legend>
          {groupBy(catalog).map(([group, list]) => (
            <div key={group}>
              <p className="text-label-sm font-semibold text-on-surface-variant uppercase tracking-wider mb-1">
                {group}
              </p>
              {list.map((p) => (
                <label
                  key={p.key}
                  className={`flex items-center gap-2 py-0.5 text-body-md ${iHold(p.key) ? 'cursor-pointer' : 'opacity-50'}`}
                >
                  <input
                    type="checkbox"
                    checked={perms.has(p.key)}
                    disabled={!iHold(p.key) && !perms.has(p.key)}
                    onChange={() => toggle(p.key)}
                  />
                  {p.label}
                </label>
              ))}
            </div>
          ))}
          <p className="text-label-sm text-on-surface-variant">
            Greyed-out items are access you do not hold, so you cannot grant them.
          </p>
        </fieldset>
        <SubmitButton busy={busy}>{role ? 'Save changes' : 'Create role'}</SubmitButton>
      </form>
    </ModalShell>
  );
}
