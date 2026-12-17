import React, { useCallback, useEffect, useState } from 'react';
import { INITIAL_NOTIFICATIONS, TENANTS } from './data/nexusData';
import { NotificationItem, PageId, TenantContext, ToastMessage, ToastType } from './types';
import { Sidebar } from './components/layout/Sidebar';
import { TopHeader } from './components/layout/TopHeader';
import { CommandPalette } from './components/layout/CommandPalette';
import { ToastStack } from './components/ui/SharedPrimitives';

import { Suspense } from 'react';
import { Route, Routes, useLocation, useNavigate } from 'react-router';
import { PAGE_PATHS, pageFromPath } from './app/routes';
import {
  AnalyticsPage,
  ApiKeysPage,
  AuditLogsPage,
  CrmPage,
  DashboardPage,
  DesignSystemPage,
  DocumentsPage,
  FinancePage,
  OrganizationsPage,
  ProjectsPage,
  RateLimitsPage,
  RolesRbacPage,
  SettingsHubPage,
  UsersPage,
  WebhooksPage,
} from './app/lazyPages';
import { NotFoundPage } from './pages/NotFoundPage';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { PageFallback } from './components/ui/PageFallback';

export default function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const activePage: PageId = pageFromPath(location.pathname) ?? 'dashboard';
  const [activeTenant, setActiveTenant] = useState<TenantContext>(TENANTS[0]);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>(INITIAL_NOTIFICATIONS);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const showToast = useCallback((message: string, type: ToastType = 'success') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleNavigate = (page: PageId) => {
    navigate(PAGE_PATHS[page]);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleChangeTenant = (tenant: TenantContext) => {
    setActiveTenant(tenant);
    showToast(`Switched active cluster context to ${tenant.name} (${tenant.region})`, 'info');
  };

  const handleQuickCreate = (action: { label: string; targetPage: PageId }) => {
    handleNavigate(action.targetPage);
    showToast(`Opened ${action.label} workflow`, 'info');
  };

  const pageProps = { activePage, onNavigate: handleNavigate, onShowToast: showToast };

  const pages = (
    <Routes>
      <Route
        path={PAGE_PATHS.dashboard}
        element={
          <DashboardPage
            activeTenant={activeTenant}
            onNavigate={handleNavigate}
            onShowToast={showToast}
          />
        }
      />
      <Route
        path={PAGE_PATHS.organizations}
        element={<OrganizationsPage onShowToast={showToast} />}
      />
      <Route path={PAGE_PATHS.users} element={<UsersPage onShowToast={showToast} />} />
      <Route
        path={PAGE_PATHS.roles}
        element={<RolesRbacPage onNavigate={handleNavigate} onShowToast={showToast} />}
      />
      <Route path={PAGE_PATHS.crm} element={<CrmPage onShowToast={showToast} />} />
      <Route path={PAGE_PATHS.projects} element={<ProjectsPage onShowToast={showToast} />} />
      <Route path={PAGE_PATHS.documents} element={<DocumentsPage onShowToast={showToast} />} />
      <Route path={PAGE_PATHS.finance} element={<FinancePage onShowToast={showToast} />} />
      <Route path={PAGE_PATHS.analytics} element={<AnalyticsPage onShowToast={showToast} />} />
      <Route path={PAGE_PATHS['audit-logs']} element={<AuditLogsPage onShowToast={showToast} />} />
      <Route path={PAGE_PATHS['settings-hub']} element={<SettingsHubPage {...pageProps} />} />
      <Route path={PAGE_PATHS['api-keys']} element={<ApiKeysPage {...pageProps} />} />
      <Route path={PAGE_PATHS.webhooks} element={<WebhooksPage {...pageProps} />} />
      <Route path={PAGE_PATHS['rate-limits']} element={<RateLimitsPage {...pageProps} />} />
      <Route path={PAGE_PATHS['design-system']} element={<DesignSystemPage {...pageProps} />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );

  return (
    <div className="min-h-screen bg-surface text-on-surface flex">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-on-primary"
      >
        Skip to main content
      </a>
      <Sidebar
        activePage={activePage}
        onNavigate={handleNavigate}
        activeTenant={activeTenant}
        onChangeTenant={handleChangeTenant}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-200 ${
          sidebarCollapsed ? 'lg:pl-16' : 'lg:pl-64'
        }`}
      >
        <TopHeader
          activePage={activePage}
          activeTenant={activeTenant}
          collapsed={sidebarCollapsed}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenCommandPalette={() => setCommandOpen(true)}
          onNavigate={handleNavigate}
          onQuickCreate={handleQuickCreate}
          notifications={notifications}
          onMarkAllRead={() =>
            setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })))
          }
          onMarkOneRead={(id) =>
            setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, unread: false } : n)))
          }
        />

        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 pt-20 pb-10 px-4 lg:px-8 max-w-[1600px] w-full mx-auto outline-none"
        >
          <ErrorBoundary resetKey={location.pathname}>
            <Suspense fallback={<PageFallback />}>{pages}</Suspense>
          </ErrorBoundary>
        </main>
      </div>

      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        onNavigate={handleNavigate}
        onSelectTenant={handleChangeTenant}
      />

      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}
