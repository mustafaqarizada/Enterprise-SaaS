import { lazy } from 'react';

// Each page is its own chunk so the first load only downloads what the user opens.
export const DashboardPage = lazy(() =>
  import('../pages/DashboardPage').then((m) => ({ default: m.DashboardPage })),
);
export const OrganizationsPage = lazy(() =>
  import('../pages/OrganizationsPage').then((m) => ({ default: m.OrganizationsPage })),
);
export const UsersPage = lazy(() =>
  import('../pages/UsersPage').then((m) => ({ default: m.UsersPage })),
);
export const RolesRbacPage = lazy(() =>
  import('../pages/RolesRbacPage').then((m) => ({ default: m.RolesRbacPage })),
);
export const CrmPage = lazy(() => import('../pages/CrmPage').then((m) => ({ default: m.CrmPage })));
export const ProjectsPage = lazy(() =>
  import('../pages/ProjectsPage').then((m) => ({ default: m.ProjectsPage })),
);
export const DocumentsPage = lazy(() =>
  import('../pages/DocumentsPage').then((m) => ({ default: m.DocumentsPage })),
);
export const FinancePage = lazy(() =>
  import('../pages/FinancePage').then((m) => ({ default: m.FinancePage })),
);
export const AnalyticsPage = lazy(() =>
  import('../pages/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage })),
);
export const AuditLogsPage = lazy(() =>
  import('../pages/AuditLogsPage').then((m) => ({ default: m.AuditLogsPage })),
);
export const SettingsHubPage = lazy(() =>
  import('../pages/SettingsHubPage').then((m) => ({ default: m.SettingsHubPage })),
);
export const ApiKeysPage = lazy(() =>
  import('../pages/ApiKeysPage').then((m) => ({ default: m.ApiKeysPage })),
);
export const WebhooksPage = lazy(() =>
  import('../pages/WebhooksPage').then((m) => ({ default: m.WebhooksPage })),
);
export const RateLimitsPage = lazy(() =>
  import('../pages/RateLimitsPage').then((m) => ({ default: m.RateLimitsPage })),
);
export const DesignSystemPage = lazy(() =>
  import('../pages/DesignSystemPage').then((m) => ({ default: m.DesignSystemPage })),
);
export const SecurityPage = lazy(() =>
  import('../pages/SecurityPage').then((m) => ({ default: m.SecurityPage })),
);
