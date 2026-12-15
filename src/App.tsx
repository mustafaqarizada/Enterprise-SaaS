import React, { useCallback, useEffect, useState } from 'react';
import { INITIAL_NOTIFICATIONS, TENANTS } from './data/nexusData';
import { NotificationItem, PageId, TenantContext, ToastMessage, ToastType } from './types';
import { Sidebar } from './components/layout/Sidebar';
import { TopHeader } from './components/layout/TopHeader';
import { CommandPalette } from './components/layout/CommandPalette';
import { ToastStack } from './components/ui/SharedPrimitives';

import { DashboardPage } from './pages/DashboardPage';
import { OrganizationsPage } from './pages/OrganizationsPage';
import { UsersPage } from './pages/UsersPage';
import { RolesRbacPage } from './pages/RolesRbacPage';
import { CrmPage } from './pages/CrmPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { DocumentsPage } from './pages/DocumentsPage';
import { FinancePage } from './pages/FinancePage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { AuditLogsPage } from './pages/AuditLogsPage';
import { SettingsHubPage } from './pages/SettingsHubPage';
import { ApiKeysPage } from './pages/ApiKeysPage';
import { WebhooksPage } from './pages/WebhooksPage';
import { RateLimitsPage } from './pages/RateLimitsPage';
import { DesignSystemPage } from './pages/DesignSystemPage';

export default function App() {
  const [activePage, setActivePage] = useState<PageId>('dashboard');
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
    setActivePage(page);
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

  const renderPage = () => {
    switch (activePage) {
      case 'dashboard':
        return (
          <DashboardPage
            activeTenant={activeTenant}
            onNavigate={handleNavigate}
            onShowToast={showToast}
          />
        );
      case 'organizations':
        return <OrganizationsPage onShowToast={showToast} />;
      case 'users':
        return <UsersPage onShowToast={showToast} />;
      case 'roles':
        return <RolesRbacPage onNavigate={handleNavigate} onShowToast={showToast} />;
      case 'crm':
        return <CrmPage onShowToast={showToast} />;
      case 'projects':
        return <ProjectsPage onShowToast={showToast} />;
      case 'documents':
        return <DocumentsPage onShowToast={showToast} />;
      case 'finance':
        return <FinancePage onShowToast={showToast} />;
      case 'analytics':
        return <AnalyticsPage onShowToast={showToast} />;
      case 'audit-logs':
        return <AuditLogsPage onShowToast={showToast} />;
      case 'settings-hub':
        return (
          <SettingsHubPage
            activePage={activePage}
            onNavigate={handleNavigate}
            onShowToast={showToast}
          />
        );
      case 'api-keys':
        return (
          <ApiKeysPage
            activePage={activePage}
            onNavigate={handleNavigate}
            onShowToast={showToast}
          />
        );
      case 'webhooks':
        return (
          <WebhooksPage
            activePage={activePage}
            onNavigate={handleNavigate}
            onShowToast={showToast}
          />
        );
      case 'rate-limits':
        return (
          <RateLimitsPage
            activePage={activePage}
            onNavigate={handleNavigate}
            onShowToast={showToast}
          />
        );
      case 'design-system':
        return (
          <DesignSystemPage
            activePage={activePage}
            onNavigate={handleNavigate}
            onShowToast={showToast}
          />
        );
      default:
        return (
          <DashboardPage
            activeTenant={activeTenant}
            onNavigate={handleNavigate}
            onShowToast={showToast}
          />
        );
    }
  };

  return (
    <div className="min-h-screen bg-surface text-on-surface flex">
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
            setNotifications((prev) =>
              prev.map((n) => (n.id === id ? { ...n, unread: false } : n))
            )
          }
        />

        <main className="flex-1 pt-20 pb-10 px-4 lg:px-8 max-w-[1600px] w-full mx-auto">
          {renderPage()}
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
