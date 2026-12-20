import { useState } from 'react';
import type { FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth, useSession } from '../auth/AuthProvider';
import { FormError, SubmitButton, TextField, describeError } from '../auth/formParts';
import { ErrorPanel, LoadingRows } from '../components/ui/QueryStates';
import { organizationApi } from '../lib/organizationApi';
import type { ToastType } from '../types';

const PLAN_LABELS: Record<string, string> = {
  starter: 'Starter',
  pro: 'Pro',
  enterprise: 'Enterprise',
};

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-label-sm text-on-surface-variant">{label}</dt>
      <dd className="text-body-md font-medium mt-0.5 break-words">{value}</dd>
    </div>
  );
}

export function OrganizationsPage({
  onShowToast,
}: {
  onShowToast: (message: string, type?: ToastType) => void;
}) {
  const session = useSession();
  const { reload } = useAuth();
  const queryClient = useQueryClient();
  const canWrite =
    session.permissions.includes('*') || session.permissions.includes('settings:write');

  const q = useQuery({
    queryKey: ['organization', session.activeTenantId],
    queryFn: organizationApi.get,
  });

  // null = untouched; the field then shows the saved name, so no copying into state is needed.
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<{ message: string; fields: Record<string, string> } | null>(
    null,
  );

  const save = useMutation({
    mutationFn: (value: string) => organizationApi.update({ name: value }),
    onSuccess: async (org) => {
      queryClient.setQueryData(['organization', session.activeTenantId], org);
      setDraft(null);
      queryClient.invalidateQueries({ queryKey: ['audit'] });
      await reload(); // the sidebar and organization switcher show the new name
      onShowToast('Organization updated', 'success');
    },
    onError: (err) => setError(describeError(err)),
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    save.mutate((draft ?? '').trim());
  }

  const org = q.data;
  const name = draft ?? org?.name ?? '';
  const dirty = !!org && name.trim() !== org.name;

  return (
    <div className="max-w-2xl space-y-6">
      <header>
        <h1 className="text-headline-lg font-semibold">Organization</h1>
        <p className="text-body-md text-on-surface-variant mt-1">
          The basics of your workspace. Changes are recorded in the audit log.
        </p>
      </header>

      {q.isPending ? (
        <LoadingRows rows={3} />
      ) : q.isError || !org ? (
        <ErrorPanel message={describeError(q.error).message} onRetry={() => q.refetch()} />
      ) : (
        <>
          <section
            aria-labelledby="org-details"
            className="bg-surface-container-lowest border border-surface-container rounded-2xl p-6"
          >
            <h2 id="org-details" className="text-headline-sm mb-4">
              Details
            </h2>
            <form onSubmit={submit} className="space-y-4" noValidate>
              <TextField
                label="Organization name"
                value={name}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={80}
                readOnly={!canWrite}
                error={error?.fields.name}
                hint={canWrite ? undefined : 'You need the settings:write permission to rename.'}
              />
              {error && !error.fields.name ? <FormError message={error.message} /> : null}
              {canWrite ? (
                <SubmitButton busy={save.isPending} disabled={!dirty || name.trim().length < 2}>
                  Save changes
                </SubmitButton>
              ) : null}
            </form>
          </section>

          <section
            aria-labelledby="org-facts"
            className="bg-surface-container-lowest border border-surface-container rounded-2xl p-6"
          >
            <h2 id="org-facts" className="text-headline-sm mb-4">
              Plan and hosting
            </h2>
            <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-4">
              <Fact label="Plan" value={PLAN_LABELS[org.plan] ?? org.plan} />
              <Fact label="Data region" value={org.region} />
              <Fact label="Address (slug)" value={org.slug} />
              <Fact label="Active members" value={String(org.memberCount)} />
              <Fact
                label="Created"
                value={new Date(org.createdAt).toLocaleDateString(undefined, {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                })}
              />
            </dl>
            <p className="text-label-sm text-on-surface-variant mt-4">
              Plan and region are managed by billing and can&apos;t be changed here yet.
            </p>
          </section>
        </>
      )}
    </div>
  );
}
