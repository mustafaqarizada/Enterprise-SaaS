import React, { useEffect, useMemo, useState } from 'react';
import { Search, ArrowRight, CornerDownLeft, Sparkles } from 'lucide-react';
import { NAV_ITEMS } from '../../data/nexusData';
import { PAGE_PERMISSIONS } from '../../app/routes';
import { useSession } from '../../auth/AuthProvider';
import { hasPermission } from '../../auth/useCan';
import { PageId, TenantContext } from '../../types';

export function CommandPalette({
  open,
  onClose,
  onNavigate,
  tenants,
  onSelectTenant,
}: {
  open: boolean;
  onClose: () => void;
  onNavigate: (page: PageId) => void;
  tenants: TenantContext[];
  onSelectTenant: (tenant: TenantContext) => void;
}) {
  const [query, setQuery] = useState('');
  const { permissions } = useSession();

  // Reset the search box whenever the palette closes (adjusting state during render).
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (!open) setQuery('');
  }

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (open) onClose();
      }
      if (e.key === 'Escape' && open) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const filteredModules = useMemo(() => {
    const q = query.trim().toLowerCase();
    const allowed = NAV_ITEMS.filter((item) => {
      const needed = PAGE_PERMISSIONS[item.id];
      return !needed || hasPermission(permissions, needed);
    });
    if (!q) return allowed;
    return allowed.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.section.toLowerCase().includes(q) ||
        item.keywords?.some((k) => k.includes(q)),
    );
  }, [query, permissions]);

  const filteredTenants = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return tenants;
    return tenants.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.region.toLowerCase().includes(q) ||
        t.plan.toLowerCase().includes(q),
    );
  }, [query, tenants]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-inverse-surface/45 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-surface-container-lowest rounded-2xl shadow-2xl border border-surface-container overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Input */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-surface-container">
          <Search className="w-4 h-4 text-primary shrink-0" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to module, tenant cluster, RBAC, webhooks, invoices..."
            className="w-full bg-transparent text-body-md text-on-surface placeholder:text-on-surface-variant focus:outline-none"
          />
          <kbd className="px-1.5 py-0.5 rounded bg-surface-container text-[10px] font-mono-data text-on-surface-variant">
            ESC
          </kbd>
        </div>

        {/* Results */}
        <div className="max-h-[60vh] overflow-y-auto p-2 space-y-3">
          {filteredModules.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-on-surface-variant">
                Platform Modules ({filteredModules.length})
              </div>
              <div className="space-y-0.5">
                {filteredModules.map((mod) => (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => {
                      onNavigate(mod.id);
                      onClose();
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-surface-container-low text-left transition-colors group cursor-pointer"
                  >
                    <div>
                      <p className="text-label-md font-semibold text-on-surface group-hover:text-primary">
                        {mod.label}
                      </p>
                      <p className="text-[11px] text-on-surface-variant">{mod.section}</p>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-on-surface-variant opacity-0 group-hover:opacity-100 transition-opacity" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {filteredTenants.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-on-surface-variant">
                Switch Active Tenant Context
              </div>
              <div className="space-y-0.5">
                {filteredTenants.map((tenant) => (
                  <button
                    key={tenant.id}
                    type="button"
                    onClick={() => {
                      onSelectTenant(tenant);
                      onClose();
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-surface-container-low text-left transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="w-6 h-6 rounded bg-primary-fixed text-on-primary-fixed flex items-center justify-center text-[11px] font-bold">
                        {tenant.shortCode}
                      </span>
                      <div>
                        <p className="text-label-sm font-semibold text-on-surface">{tenant.name}</p>
                        <p className="text-[11px] font-mono-data text-on-surface-variant">
                          {tenant.region} · {tenant.mrr}
                        </p>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-surface-container text-[10px] font-mono-data text-on-surface-variant">
                      Switch
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {filteredModules.length === 0 && filteredTenants.length === 0 && (
            <div className="py-10 text-center text-on-surface-variant">
              <Sparkles className="w-6 h-6 mx-auto mb-2 text-outline" />
              <p className="text-body-sm">
                No matching modules or tenants for &ldquo;{query}&rdquo;
              </p>
            </div>
          )}
        </div>

        <div className="px-4 py-2 bg-surface-container-low border-t border-surface-container flex items-center justify-between text-[11px] text-on-surface-variant font-mono-data">
          <span>Nexus Command Router v4.8</span>
          <span className="flex items-center gap-1">
            <CornerDownLeft className="w-3 h-3" /> Click to jump
          </span>
        </div>
      </div>
    </div>
  );
}
