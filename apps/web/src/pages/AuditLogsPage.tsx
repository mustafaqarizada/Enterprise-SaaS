import { useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useSession } from '../auth/AuthProvider';
import { describeError } from '../auth/formParts';
import { EmptyPanel, ErrorPanel, LoadingRows } from '../components/ui/QueryStates';
import { teamApi } from '../lib/teamApi';
import type { ToastType } from '../types';

const FILTERS = [
  { value: '', label: 'All events' },
  { value: 'member.', label: 'Member changes' },
  { value: 'invitation.', label: 'Invitations' },
  { value: 'auth.', label: 'Sign-ins' },
  { value: 'tenant.', label: 'Organization' },
  { value: 'crm.', label: 'CRM' },
  { value: 'project.', label: 'Projects' },
  { value: 'finance.', label: 'Finance' },
  { value: 'document.', label: 'Documents' },
];

export function AuditLogsPage(_props: {
  onShowToast: (message: string, type?: ToastType) => void;
}) {
  const session = useSession();
  const canRead = session.permissions.includes('*') || session.permissions.includes('audit:read');
  const [action, setAction] = useState('');

  const q = useInfiniteQuery({
    queryKey: ['audit', session.activeTenantId, action],
    queryFn: ({ pageParam }) => teamApi.audit({ action, cursor: pageParam, limit: 50 }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: canRead,
  });
  const items = q.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <div className="space-y-space-lg">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-headline-lg font-semibold">Audit log</h1>
          <p className="text-body-sm text-on-surface-variant mt-1">
            A permanent, append-only record of who did what. Entries cannot be edited or deleted.
          </p>
        </div>
        <select
          aria-label="Filter events"
          value={action}
          onChange={(e) => setAction(e.target.value)}
          className="h-9 px-3 rounded-lg bg-surface-container-lowest border border-surface-container text-body-sm self-start"
        >
          {FILTERS.map((f) => (
            <option key={f.value} value={f.value}>
              {f.label}
            </option>
          ))}
        </select>
      </div>

      <section
        aria-label="Audit entries"
        className="bg-surface-container-lowest rounded-xl border border-surface-container/70 overflow-hidden"
      >
        {!canRead ? (
          <EmptyPanel title="No access">
            You need the audit:read permission to see this page.
          </EmptyPanel>
        ) : q.isPending ? (
          <LoadingRows rows={8} />
        ) : q.isError ? (
          <ErrorPanel message={describeError(q.error).message} onRetry={() => void q.refetch()} />
        ) : items.length === 0 ? (
          <EmptyPanel title="No events yet" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-body-sm">
              <thead className="bg-surface-container-low text-label-sm text-on-surface-variant">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-semibold">
                    When
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">
                    Event
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">
                    Actor
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">
                    Details
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">
                    IP
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-container/70">
                {items.map((e) => (
                  <tr key={e.id}>
                    <td className="px-4 py-2.5 whitespace-nowrap text-on-surface-variant">
                      <time dateTime={e.createdAt}>{new Date(e.createdAt).toLocaleString()}</time>
                    </td>
                    <td className="px-4 py-2.5 font-mono-data">{e.action}</td>
                    <td className="px-4 py-2.5">{e.actor?.name ?? 'System'}</td>
                    <td className="px-4 py-2.5 text-on-surface-variant">
                      {Object.entries(e.metadata)
                        .map(([k, v]) => `${k}: ${String(v)}`)
                        .join(' · ') || '—'}
                    </td>
                    <td className="px-4 py-2.5 font-mono-data text-on-surface-variant">
                      {e.ipAddress ?? '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {q.hasNextPage && (
          <div className="p-3 border-t border-surface-container/70 text-center">
            <button
              type="button"
              disabled={q.isFetchingNextPage}
              onClick={() => void q.fetchNextPage()}
              className="px-4 py-2 rounded-xl border border-outline-variant text-label-md font-semibold hover:bg-surface-container-low disabled:opacity-60 cursor-pointer"
            >
              {q.isFetchingNextPage ? 'Loading…' : 'Load older events'}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
