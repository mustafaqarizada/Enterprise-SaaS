import { useState } from 'react';
import type { FormEvent } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Ban,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
} from 'lucide-react';
import type { TeamMember } from '@nexus/shared';
import { useSession } from '../auth/AuthProvider';
import { initialsOf } from '../auth/tenants';
import { useCan } from '../auth/useCan';
import { FormError, SubmitButton, TextField, describeError } from '../auth/formParts';
import { ModalShell } from '../components/ui/SharedPrimitives';
import { EmptyPanel, ErrorPanel, LoadingRows } from '../components/ui/QueryStates';
import { teamApi } from '../lib/teamApi';
import type { ToastType } from '../types';

const PAGE_SIZE = 25;
type Confirm = { kind: 'suspend' | 'remove'; member: TeamMember } | null;

export function UsersPage({
  onShowToast,
}: {
  onShowToast: (message: string, type?: ToastType) => void;
}) {
  const session = useSession();
  const canWrite = useCan('users:write');
  const canSeeRoles = useCan('roles:read');
  const qc = useQueryClient();
  const tenantKey = session.activeTenantId;

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [offset, setOffset] = useState(0);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [confirm, setConfirm] = useState<Confirm>(null);

  const members = useQuery({
    queryKey: ['members', tenantKey, search, status, offset],
    queryFn: () => teamApi.members({ search, status, limit: PAGE_SIZE, offset }),
    placeholderData: keepPreviousData,
  });
  const roles = useQuery({
    queryKey: ['roles', tenantKey],
    queryFn: teamApi.roles,
    enabled: canSeeRoles,
  });
  const invitations = useQuery({
    queryKey: ['invitations', tenantKey],
    queryFn: teamApi.invitations,
  });

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['members', tenantKey] });
    void qc.invalidateQueries({ queryKey: ['invitations', tenantKey] });
  };
  const onError = (err: unknown) => onShowToast(describeError(err).message, 'error');

  const changeRole = useMutation({
    mutationFn: (v: { userId: string; roleId: string }) => teamApi.changeRole(v.userId, v.roleId),
    onSuccess: () => {
      onShowToast('Role updated', 'success');
      refresh();
    },
    onError,
  });
  const setMemberStatus = useMutation({
    mutationFn: (v: { userId: string; status: 'ACTIVE' | 'SUSPENDED' }) =>
      teamApi.setStatus(v.userId, v.status),
    onSuccess: (_d, v) => {
      onShowToast(v.status === 'ACTIVE' ? 'Member reactivated' : 'Member suspended', 'info');
      setConfirm(null);
      refresh();
    },
    onError,
  });
  const removeMember = useMutation({
    mutationFn: (userId: string) => teamApi.remove(userId),
    onSuccess: () => {
      onShowToast('Member removed', 'info');
      setConfirm(null);
      refresh();
    },
    onError,
  });
  const revoke = useMutation({
    mutationFn: (id: string) => teamApi.revokeInvitation(id),
    onSuccess: () => {
      onShowToast('Invitation revoked', 'info');
      refresh();
    },
    onError,
  });

  const total = members.data?.total ?? 0;
  const items = members.data?.items ?? [];

  return (
    <div className="space-y-space-lg">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-headline-lg font-semibold">Users</h1>
          <p className="text-body-sm text-on-surface-variant mt-1">
            People with access to {session.tenants.find((t) => t.id === tenantKey)?.name}.
          </p>
        </div>
        {canWrite && (
          <button
            type="button"
            onClick={() => setInviteOpen(true)}
            className="h-9 px-4 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-label-sm font-semibold flex items-center gap-1.5 cursor-pointer self-start"
          >
            <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
            Invite user
          </button>
        )}
      </div>

      <div className="bg-surface-container-lowest rounded-xl p-3 border border-surface-container/70 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[220px]">
          <Search
            className="w-4 h-4 text-on-surface-variant absolute left-3 top-2.5"
            aria-hidden="true"
          />
          <input
            aria-label="Search users"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setOffset(0);
            }}
            placeholder="Search by name or email"
            className="w-full h-9 pl-9 pr-3 rounded-lg bg-surface-container-low text-body-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>
        <select
          aria-label="Filter by status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setOffset(0);
          }}
          className="h-9 px-3 rounded-lg bg-surface-container-low text-body-sm"
        >
          <option value="">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="SUSPENDED">Suspended</option>
        </select>
      </div>

      <section
        aria-label="Members"
        className="bg-surface-container-lowest rounded-xl border border-surface-container/70 overflow-hidden"
      >
        {members.isPending ? (
          <LoadingRows />
        ) : members.isError ? (
          <ErrorPanel
            message={describeError(members.error).message}
            onRetry={() => void members.refetch()}
          />
        ) : items.length === 0 ? (
          <EmptyPanel title="No users found">
            {search || status
              ? 'Try a different search or filter.'
              : 'Invite your team to get started.'}
          </EmptyPanel>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-body-sm">
              <thead className="bg-surface-container-low text-label-sm text-on-surface-variant">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-semibold">
                    User
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">
                    Role
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">
                    Two-factor
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">
                    Last sign-in
                  </th>
                  {canWrite && (
                    <th scope="col" className="px-4 py-2.5 font-semibold text-right">
                      Actions
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-container/70">
                {items.map((m) => {
                  const isSelf = m.userId === session.user.id;
                  return (
                    <tr key={m.userId}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <span
                            aria-hidden="true"
                            className="w-8 h-8 rounded-full bg-primary-fixed text-on-primary-fixed flex items-center justify-center text-xs font-semibold"
                          >
                            {initialsOf(m.name)}
                          </span>
                          <div className="min-w-0">
                            <p className="font-semibold truncate">
                              {m.name}
                              {isSelf && (
                                <span className="ml-1.5 text-label-sm text-on-surface-variant">
                                  (you)
                                </span>
                              )}
                            </p>
                            <p className="text-label-sm text-on-surface-variant truncate">
                              {m.email}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {canWrite && !isSelf && roles.data ? (
                          <select
                            aria-label={`Role for ${m.name}`}
                            value={m.role.id}
                            disabled={changeRole.isPending}
                            onChange={(e) =>
                              changeRole.mutate({ userId: m.userId, roleId: e.target.value })
                            }
                            className="h-8 px-2 rounded-lg bg-surface-container-low text-body-sm"
                          >
                            {roles.data.map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.name}
                              </option>
                            ))}
                          </select>
                        ) : (
                          m.role.name
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {m.status === 'ACTIVE' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 text-micro-badge">
                            <CheckCircle2 className="w-3 h-3" aria-hidden="true" /> Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 text-rose-800 text-micro-badge">
                            <Ban className="w-3 h-3" aria-hidden="true" /> Suspended
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {m.mfaEnabled ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700">
                            <ShieldCheck className="w-4 h-4" aria-hidden="true" /> On
                          </span>
                        ) : (
                          <span className="text-on-surface-variant">Off</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-on-surface-variant">
                        {m.lastLoginAt ? new Date(m.lastLoginAt).toLocaleString() : 'Never'}
                      </td>
                      {canWrite && (
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          {!isSelf && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  m.status === 'ACTIVE'
                                    ? setConfirm({ kind: 'suspend', member: m })
                                    : setMemberStatus.mutate({ userId: m.userId, status: 'ACTIVE' })
                                }
                                className="px-2.5 py-1.5 rounded-lg text-label-sm font-semibold text-primary hover:bg-surface-container-low cursor-pointer"
                              >
                                {m.status === 'ACTIVE' ? 'Suspend' : 'Reactivate'}
                              </button>
                              <button
                                type="button"
                                aria-label={`Remove ${m.name}`}
                                onClick={() => setConfirm({ kind: 'remove', member: m })}
                                className="p-1.5 rounded-lg text-error hover:bg-error-container/50 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" aria-hidden="true" />
                              </button>
                            </>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {total > PAGE_SIZE && (
          <nav
            aria-label="Pagination"
            className="flex items-center justify-between px-4 py-2.5 border-t border-surface-container/70 text-label-sm text-on-surface-variant"
          >
            <span>
              {offset + 1}–{Math.min(offset + PAGE_SIZE, total)} of {total}
            </span>
            <span className="flex gap-1">
              <button
                type="button"
                aria-label="Previous page"
                disabled={offset === 0}
                onClick={() => setOffset((o) => Math.max(0, o - PAGE_SIZE))}
                className="p-1.5 rounded-lg hover:bg-surface-container-low disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Next page"
                disabled={offset + PAGE_SIZE >= total}
                onClick={() => setOffset((o) => o + PAGE_SIZE)}
                className="p-1.5 rounded-lg hover:bg-surface-container-low disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </span>
          </nav>
        )}
      </section>

      {(invitations.data?.length ?? 0) > 0 && (
        <section
          aria-labelledby="pending-heading"
          className="bg-surface-container-lowest rounded-xl border border-surface-container/70 p-4"
        >
          <h2 id="pending-heading" className="text-headline-sm mb-2">
            Pending invitations
          </h2>
          <ul className="divide-y divide-surface-container/70">
            {invitations.data!.map((inv) => (
              <li key={inv.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-body-md font-semibold truncate">{inv.email}</p>
                  <p className="text-label-sm text-on-surface-variant">
                    {inv.role.name} · expires {new Date(inv.expiresAt).toLocaleDateString()}
                  </p>
                </div>
                {canWrite && (
                  <button
                    type="button"
                    onClick={() => revoke.mutate(inv.id)}
                    disabled={revoke.isPending}
                    className="px-2.5 py-1.5 rounded-lg text-label-sm font-semibold text-error hover:bg-error-container/50 cursor-pointer"
                  >
                    Revoke
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <InviteDialog
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        roles={roles.data ?? []}
        onInvited={(email) => {
          setInviteOpen(false);
          onShowToast(`Invitation sent to ${email}`, 'success');
          refresh();
        }}
      />

      <ModalShell
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        title={confirm?.kind === 'remove' ? 'Remove member?' : 'Suspend member?'}
        subtitle={
          confirm?.kind === 'remove'
            ? `${confirm.member.name} will lose access to this organization.`
            : `${confirm?.member.name} will be signed out of this organization until reactivated.`
        }
        maxWidth="max-w-md"
      >
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => setConfirm(null)}
            className="px-4 py-2 rounded-xl border border-outline-variant text-label-md font-semibold cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={setMemberStatus.isPending || removeMember.isPending}
            onClick={() => {
              if (!confirm) return;
              if (confirm.kind === 'remove') removeMember.mutate(confirm.member.userId);
              else setMemberStatus.mutate({ userId: confirm.member.userId, status: 'SUSPENDED' });
            }}
            className="px-4 py-2 rounded-xl bg-error text-on-error text-label-md font-semibold cursor-pointer disabled:opacity-60"
          >
            {confirm?.kind === 'remove' ? 'Remove' : 'Suspend'}
          </button>
        </div>
      </ModalShell>
    </div>
  );
}

function InviteDialog({
  open,
  onClose,
  roles,
  onInvited,
}: {
  open: boolean;
  onClose: () => void;
  roles: { id: string; name: string }[];
  onInvited: (email: string) => void;
}) {
  const [email, setEmail] = useState('');
  const [roleId, setRoleId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const chosen = roleId || roles.find((r) => r.name === 'Member')?.id || roles[0]?.id || '';

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await teamApi.invite(email.trim(), chosen);
      const sent = email.trim();
      setEmail('');
      onInvited(sent);
    } catch (err) {
      setError(describeError(err).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Invite a user"
      subtitle="They receive a link valid for 7 days."
      maxWidth="max-w-md"
    >
      <form onSubmit={(e) => void submit(e)} className="space-y-4" noValidate>
        <FormError message={error} />
        <TextField
          label="Email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoFocus
        />
        <div>
          <label htmlFor="invite-role" className="block text-label-md font-semibold mb-1.5">
            Role
          </label>
          <select
            id="invite-role"
            value={chosen}
            onChange={(e) => setRoleId(e.target.value)}
            className="w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 text-body-md"
          >
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </div>
        <SubmitButton busy={busy} disabled={!chosen}>
          Send invitation
        </SubmitButton>
      </form>
    </ModalShell>
  );
}
