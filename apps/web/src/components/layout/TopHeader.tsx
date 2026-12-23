import React, { useState, useRef, useEffect } from 'react';
import {
  Search,
  Plus,
  Bell,
  HelpCircle,
  Menu,
  ChevronRight,
  Building2,
  UserPlus,
  KanbanSquare,
  ReceiptText,
  KeyRound,
  CheckCheck,
  Sun,
  Moon,
} from 'lucide-react';
import { NAV_ITEMS } from '../../data/nexusData';
import { NotificationItem, PageId, TenantContext } from '../../types';
import { useTheme } from '../../lib/theme';

export function TopHeader({
  activePage,
  activeTenant,
  collapsed,
  onOpenMobileMenu,
  onOpenCommandPalette,
  onNavigate,
  onQuickCreate,
  notifications,
  onMarkAllRead,
  onMarkOneRead,
}: {
  activePage: PageId;
  activeTenant: TenantContext;
  collapsed: boolean;
  onOpenMobileMenu: () => void;
  onOpenCommandPalette: () => void;
  onNavigate: (page: PageId) => void;
  onQuickCreate: (action: { label: string; targetPage: PageId }) => void;
  notifications: NotificationItem[];
  onMarkAllRead: () => void;
  onMarkOneRead: (id: string) => void;
}) {
  const { dark, toggle: toggleTheme } = useTheme();
  const [newMenuOpen, setNewMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const newRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  const currentNav = NAV_ITEMS.find((n) => n.id === activePage) ?? NAV_ITEMS[0];
  const unreadCount = notifications.filter((n) => n.unread).length;

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (newRef.current && !newRef.current.contains(e.target as Node)) {
        setNewMenuOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const quickActions: { label: string; desc: string; targetPage: PageId; icon: React.ReactNode }[] =
    [
      {
        label: 'Provision Tenant',
        desc: 'Dedicated VPC or SaaS cluster',
        targetPage: 'organizations',
        icon: <Building2 className="w-4 h-4 text-primary" />,
      },
      {
        label: 'Invite Workforce User',
        desc: 'SCIM / SAML 2.0 onboarding',
        targetPage: 'users',
        icon: <UserPlus className="w-4 h-4 text-primary" />,
      },
      {
        label: 'Create Sprint Task',
        desc: 'Assign to Sprint 42 backlog',
        targetPage: 'projects',
        icon: <KanbanSquare className="w-4 h-4 text-primary" />,
      },
      {
        label: 'Issue Enterprise Invoice',
        desc: 'Multi-currency Net 30/ACH',
        targetPage: 'finance',
        icon: <ReceiptText className="w-4 h-4 text-primary" />,
      },
      {
        label: 'Mint API Key / mTLS',
        desc: 'Scoped service credential',
        targetPage: 'api-keys',
        icon: <KeyRound className="w-4 h-4 text-primary" />,
      },
    ];

  return (
    <header
      className={`fixed top-0 right-0 left-0 ${
        collapsed ? 'lg:left-16' : 'lg:left-64'
      } h-14 z-20 bg-surface-container-lowest/85 backdrop-blur-xl border-b border-surface-container px-4 lg:px-6 flex items-center justify-between gap-4 transition-all duration-200`}
    >
      {/* Left: Mobile Menu + Breadcrumbs */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low cursor-pointer"
          aria-label="Open navigation"
        >
          <Menu className="w-5 h-5" />
        </button>

        <nav className="flex items-center gap-1.5 text-label-sm min-w-0">
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="text-on-surface-variant hover:text-primary transition-colors hidden sm:inline cursor-pointer"
          >
            {activeTenant.name}
          </button>
          <ChevronRight className="w-3.5 h-3.5 text-outline hidden sm:inline shrink-0" />
          <span className="text-on-surface-variant hidden md:inline truncate">
            {currentNav.section}
          </span>
          <ChevronRight className="w-3.5 h-3.5 text-outline hidden md:inline shrink-0" />
          <span className="font-semibold text-on-surface truncate">{currentNav.label}</span>
        </nav>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Global Search Trigger */}
        <button
          type="button"
          onClick={onOpenCommandPalette}
          className="flex items-center justify-between gap-4 h-8 px-2.5 sm:w-56 rounded-lg bg-surface-container-low hover:bg-surface-container text-on-surface-variant transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2 text-body-sm truncate">
            <Search className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline truncate">Search or jump to...</span>
          </span>
          <kbd className="hidden sm:inline-flex px-1.5 py-0.5 rounded bg-surface-container-lowest text-on-surface-variant font-mono-data text-[10px] border border-surface-container">
            ⌘K
          </kbd>
        </button>

        {/* + New Quick Action */}
        <div className="relative" ref={newRef}>
          <button
            type="button"
            onClick={() => setNewMenuOpen((o) => !o)}
            className="h-8 px-3 rounded-lg bg-primary hover:bg-primary-container text-on-primary text-label-sm font-semibold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">New</span>
          </button>

          {newMenuOpen && (
            <div className="absolute right-0 mt-2 w-68 rounded-xl bg-surface-container-lowest shadow-xl border border-surface-container p-1.5 z-50">
              <div className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-on-surface-variant">
                Quick Provision &amp; Create
              </div>
              {quickActions.map((act) => (
                <button
                  key={act.label}
                  type="button"
                  onClick={() => {
                    onQuickCreate({ label: act.label, targetPage: act.targetPage });
                    setNewMenuOpen(false);
                  }}
                  className="w-full flex items-start gap-2.5 px-2.5 py-2 rounded-lg hover:bg-surface-container-low text-left transition-colors cursor-pointer"
                >
                  <div className="p-1.5 rounded-lg bg-primary-fixed/50 shrink-0 mt-0.5">
                    {act.icon}
                  </div>
                  <div className="min-w-0">
                    <p className="text-label-sm font-semibold text-on-surface">{act.label}</p>
                    <p className="text-[11px] text-on-surface-variant truncate">{act.desc}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Notifications Bell */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => setNotifOpen((o) => !o)}
            className="relative w-8 h-8 rounded-lg bg-surface-container-low hover:bg-surface-container text-on-surface-variant hover:text-on-surface flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Notifications"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-surface-container-lowest" />
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl bg-surface-container-lowest shadow-xl border border-surface-container overflow-hidden z-50">
              <div className="px-4 py-2.5 bg-surface-container-low/70 border-b border-surface-container flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-label-md font-semibold text-on-surface">
                    Platform Alerts
                  </span>
                  {unreadCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-rose-100 text-rose-800 font-mono-data text-[10px]">
                      {unreadCount} new
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onMarkAllRead}
                  className="text-label-sm text-primary hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Mark all read</span>
                </button>
              </div>
              <div className="divide-y divide-surface-container-low max-h-80 overflow-y-auto">
                {notifications.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      onMarkOneRead(n.id);
                      onNavigate(n.targetPage);
                      setNotifOpen(false);
                    }}
                    className={`w-full text-left px-4 py-3 hover:bg-surface-container-low/70 transition-colors cursor-pointer ${
                      n.unread ? 'bg-primary-fixed/15' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-label-sm font-semibold text-on-surface truncate">
                        {n.title}
                      </span>
                      <span className="text-[11px] font-mono-data text-on-surface-variant shrink-0">
                        {n.time}
                      </span>
                    </div>
                    <p className="text-body-sm text-on-surface-variant mt-0.5 line-clamp-2">
                      {n.detail}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Light / dark theme */}
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
          title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
          className="w-8 h-8 rounded-lg bg-surface-container-low hover:bg-surface-container text-on-surface-variant hover:text-on-surface flex items-center justify-center transition-colors cursor-pointer"
        >
          {dark ? (
            <Sun className="w-4 h-4" aria-hidden="true" />
          ) : (
            <Moon className="w-4 h-4" aria-hidden="true" />
          )}
        </button>

        {/* Help / Design System Quick Jump */}
        <button
          type="button"
          onClick={() => onNavigate('design-system')}
          className="w-8 h-8 rounded-lg bg-surface-container-low hover:bg-surface-container text-on-surface-variant hover:text-on-surface flex items-center justify-center transition-colors cursor-pointer"
          title="Design System & Component Specs"
        >
          <HelpCircle className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}
