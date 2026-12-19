import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { INITIAL_NOTIFICATIONS } from './data/nexusData';
import { NotificationItem, PageId, TenantContext, ToastMessage, ToastType } from './types';
import { Sidebar } from './components/layout/Sidebar';
import { TopHeader } from './components/layout/TopHeader';
import { CommandPalette } from './components/layout/CommandPalette';
import { ToastStack } from './components/ui/SharedPrimitives';

import { Suspense } from 'react';
import { Route, Routes, useLocation, useNavigate } from 'react-router';
import { AuthProvider, useSession, useAuth } from './auth/AuthProvider';
import { RequireAuth } from './auth/RequireAuth';
import { toTenantContext } from './auth/tenants';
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
  SecurityPage,
  SettingsHubPage,
  UsersPage,
  WebhooksPage,
} from './app/lazyPages';
import { NotFoundPage } from './pages/NotFoundPage';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { PageFallback } from './components/ui/PageFallback';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage';
import { AcceptInvitePage } from './pages/auth/AcceptInvitePage';

/** The signed-in application shell. Only rendered behind <RequireAuth>. */
function AppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const activePage: PageId = pageFromPath(location.pathname) ?? 'dashboard';
  const session = useSession();
  const { switchTenant, logout } = useAuth();
  const tenants = useMemo(() => session.tenants.map(toTenantContext), [session.tenants]);
  const activeTenantRaw = session.tenants.find((t) => t.id === session.activeTenantId)!;
  const activeTenant = useMemo(() => toTenantContext(activeTenantRaw), [activeTenantRaw]);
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
    if (tenant.id === activeTenant.id) return;
    switchTenant(tenant.id).then(
      () => showToast(`Switched to ${tenant.name}`, 'info'),
      () => showToast('Could not switch organization', 'error'),
    );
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
      <Route path="/account/security" element={<SecurityPage onShowToast={showToast} />} />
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
        tenants={tenants}
        onChangeTenant={handleChangeTenant}
        user={{ name: session.user.name, roleName: activeTenantRaw.role.name }}
        onOpenSecurity={() => navigate('/account/security')}
        onSignOut={() => void logout()}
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
        tenants={tenants}
        onSelectTenant={handleChangeTenant}
      />

      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/accept-invite" element={<AcceptInvitePage />} />
        <Route
          path="/*"
          element={
            <RequireAuth>
              <AppShell />
            </RequireAuth>
          }
        />
      </Routes>
    </AuthProvider>
  );
}
