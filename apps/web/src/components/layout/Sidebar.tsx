import React, { useState } from 'react';
import {
  LayoutDashboard,
  Building2,
  Users,
  ShieldCheck,
  Briefcase,
  KanbanSquare,
  FolderLock,
  ReceiptText,
  BarChart3,
  FileSearch,
  Settings,
  KeyRound,
  Webhook,
  Gauge,
  LogOut,
  Palette,
  ChevronsUpDown,
  Check,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from 'lucide-react';
import { NAV_ITEMS } from '../../data/nexusData';
import { PageId, TenantContext } from '../../types';
import { initialsOf } from '../../auth/tenants';

const PAGE_ICONS: Record<PageId, React.ReactNode> = {
  dashboard: <LayoutDashboard className="w-[17px] h-[17px]" />,
  organizations: <Building2 className="w-[17px] h-[17px]" />,
  users: <Users className="w-[17px] h-[17px]" />,
  roles: <ShieldCheck className="w-[17px] h-[17px]" />,
  crm: <Briefcase className="w-[17px] h-[17px]" />,
  projects: <KanbanSquare className="w-[17px] h-[17px]" />,
  documents: <FolderLock className="w-[17px] h-[17px]" />,
  finance: <ReceiptText className="w-[17px] h-[17px]" />,
  analytics: <BarChart3 className="w-[17px] h-[17px]" />,
  'audit-logs': <FileSearch className="w-[17px] h-[17px]" />,
  'settings-hub': <Settings className="w-[17px] h-[17px]" />,
  'api-keys': <KeyRound className="w-[17px] h-[17px]" />,
  webhooks: <Webhook className="w-[17px] h-[17px]" />,
  'rate-limits': <Gauge className="w-[17px] h-[17px]" />,
  'design-system': <Palette className="w-[17px] h-[17px]" />,
};

const SECTIONS = [
  'Overview & Tenancy',
  'Workforce & IAM',
  'Operations & Revenue',
  'Intelligence & Observability',
  'Developer & Platform Hub',
];

export function Sidebar({
  activePage,
  onNavigate,
  activeTenant,
  tenants,
  onChangeTenant,
  user,
  onOpenSecurity,
  onSignOut,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  activeTenant: TenantContext;
  tenants: TenantContext[];
  onChangeTenant: (tenant: TenantContext) => void;
  user: { name: string; roleName: string };
  onOpenSecurity: () => void;
  onSignOut: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  const [tenantMenuOpen, setTenantMenuOpen] = useState(false);

  const badgeStyle = (tone?: string) => {
    switch (tone) {
      case 'rose':
        return 'bg-rose-50 text-rose-700';
      case 'emerald':
        return 'bg-emerald-50 text-emerald-700';
      case 'primary':
        return 'bg-primary-fixed text-on-primary-fixed';
      default:
        return 'bg-surface-container text-on-surface-variant';
    }
  };

  const sidebarBody = (
    <div className="flex flex-col h-full bg-surface-container-lowest shadow-[0_1px_12px_rgba(19,27,46,0.05)] border-r border-surface-container">
      {/* Brand Row */}
      <div className="h-14 px-3.5 flex items-center justify-between border-b border-surface-container-low shrink-0">
        <button
          type="button"
          onClick={() => onNavigate('dashboard')}
          className="flex items-center gap-2.5 min-w-0 cursor-pointer"
        >
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-primary to-primary-container text-on-primary flex items-center justify-center font-bold text-sm shadow-sm shrink-0">
            N
          </div>
          {!collapsed && (
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-semibold text-on-surface tracking-tight truncate">
                Nexus OS
              </span>
              <span className="px-1.5 py-0.5 rounded bg-surface-container-high text-primary font-mono-data text-[10px]">
                v4.8
              </span>
            </div>
          )}
        </button>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onToggleCollapse}
            className="hidden lg:flex p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low transition-colors cursor-pointer"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Tenant Switcher */}
      <div className="p-3 border-b border-surface-container-low relative shrink-0">
        <button
          type="button"
          onClick={() => setTenantMenuOpen((prev) => !prev)}
          className={`w-full flex items-center ${
            collapsed ? 'justify-center p-1.5' : 'justify-between px-2.5 py-2'
          } rounded-xl bg-surface-container-low hover:bg-surface-container transition-colors text-left cursor-pointer`}
          title={`${activeTenant.name} · ${activeTenant.plan}`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-primary text-on-primary flex items-center justify-center font-bold text-xs shrink-0">
              {activeTenant.shortCode}
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <p className="text-label-md font-semibold text-on-surface truncate leading-tight">
                  {activeTenant.name}
                </p>
                <p className="text-micro-badge text-on-surface-variant truncate">
                  {activeTenant.plan}
                </p>
              </div>
            )}
          </div>
          {!collapsed && (
            <ChevronsUpDown className="w-3.5 h-3.5 text-on-surface-variant shrink-0" />
          )}
        </button>

        {tenantMenuOpen && (
          <div
            className={`absolute ${
              collapsed ? 'left-16 top-2 w-64' : 'left-3 right-3 top-[66px]'
            } z-50 bg-surface-container-lowest rounded-xl shadow-xl border border-surface-container p-1.5 space-y-1`}
          >
            <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-on-surface-variant">
              Switch organization
            </div>
            {tenants.map((tenant) => {
              const selected = tenant.id === activeTenant.id;
              return (
                <button
                  key={tenant.id}
                  type="button"
                  onClick={() => {
                    onChangeTenant(tenant);
                    setTenantMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer ${
                    selected
                      ? 'bg-primary-fixed/60 text-on-primary-fixed'
                      : 'hover:bg-surface-container-low text-on-surface'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-6 h-6 rounded bg-primary/15 text-primary flex items-center justify-center text-[11px] font-bold shrink-0">
                      {tenant.shortCode}
                    </div>
                    <div className="min-w-0">
                      <p className="text-label-sm font-semibold truncate">{tenant.name}</p>
                      <p className="text-[10px] font-mono-data text-on-surface-variant truncate">
                        {tenant.region} · {tenant.mrr}
                      </p>
                    </div>
                  </div>
                  {selected && <Check className="w-3.5 h-3.5 text-primary shrink-0" />}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Navigation List */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
        {SECTIONS.map((section) => {
          const items = NAV_ITEMS.filter((n) => n.section === section);
          return (
            <div key={section}>
              {!collapsed && (
                <div className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-on-surface-variant/80">
                  {section}
                </div>
              )}
              <div className="space-y-0.5">
                {items.map((item) => {
                  const isActive = activePage === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onNavigate(item.id);
                        onCloseMobile();
                      }}
                      title={collapsed ? item.label : undefined}
                      className={`w-full flex items-center ${
                        collapsed ? 'justify-center px-2 py-2' : 'justify-between px-2.5 py-1.5'
                      } rounded-lg text-label-sm transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-primary-fixed/75 text-on-primary-fixed font-semibold shadow-2xs'
                          : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className={isActive ? 'text-primary' : 'text-on-surface-variant'}>
                          {PAGE_ICONS[item.id]}
                        </span>
                        {!collapsed && <span className="truncate">{item.label}</span>}
                      </div>
                      {!collapsed && item.badge && (
                        <span
                          className={`px-1.5 py-0.5 rounded font-mono-data text-[10px] shrink-0 ${badgeStyle(
                            item.badgeTone,
                          )}`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Bottom User Card */}
      <div className="p-3 border-t border-surface-container-low shrink-0 space-y-1.5">
        <button
          type="button"
          onClick={onOpenSecurity}
          className={`w-full flex items-center ${
            collapsed ? 'justify-center p-1' : 'gap-2.5 px-2.5 py-2'
          } rounded-xl bg-surface-container-low hover:bg-surface-container transition-colors text-left cursor-pointer`}
          title={`${user.name} · ${user.roleName} · Account security`}
        >
          <div className="relative shrink-0">
            <div className="w-8 h-8 rounded-full bg-primary text-on-primary flex items-center justify-center font-semibold text-xs">
              {initialsOf(user.name)}
            </div>
            <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-surface-container-lowest" />
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="text-label-md font-semibold text-on-surface truncate leading-tight">
                {user.name}
              </p>
              <p className="text-[11px] text-on-surface-variant truncate">
                {user.roleName} · Account security
              </p>
            </div>
          )}
        </button>
        <button
          type="button"
          onClick={onSignOut}
          aria-label="Sign out"
          title="Sign out"
          className={`w-full flex items-center ${
            collapsed ? 'justify-center p-2' : 'gap-2.5 px-2.5 py-2'
          } rounded-xl text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface transition-colors cursor-pointer text-label-md`}
        >
          <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
          {!collapsed && <span>Sign out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside
        className={`hidden lg:block fixed top-0 left-0 bottom-0 z-30 transition-all duration-200 ${
          collapsed ? 'w-16' : 'w-64'
        }`}
      >
        {sidebarBody}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-inverse-surface/40 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <aside className="relative w-68 max-w-[85vw] h-full z-10">{sidebarBody}</aside>
        </div>
      )}
    </>
  );
}
