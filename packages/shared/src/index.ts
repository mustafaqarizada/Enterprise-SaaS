/** Contracts shared by the API and the web app. Keep this package free of runtime dependencies. */

export interface HealthResponse {
  status: 'ok' | 'degraded';
  service: string;
  version: string;
  uptimeSeconds: number;
  timestamp: string;
}

/** What the API returns about the signed-in user (login, register, refresh, /auth/me). */
export interface AuthUser {
  id: string;
  email: string;
  name: string;
  mfaEnabled: boolean;
}

export interface AuthTenant {
  id: string;
  name: string;
  slug: string;
  plan: string;
  region: string;
  role: { id: string; name: string };
}

export interface AuthSessionResponse {
  user: AuthUser;
  /** Every organization the user belongs to. */
  tenants: AuthTenant[];
  /** The organization the session is working in, or null until the user picks one. */
  activeTenantId: string | null;
  /** Permissions the user holds in the active tenant ("*" means all). */
  permissions: string[];
}

/** Returned by POST /auth/login instead of a session when the account has two-factor turned on. */
export interface MfaChallengeResponse {
  mfaRequired: true;
  /** Short-lived (5 min); send it back with the code to POST /auth/mfa/login. */
  mfaToken: string;
}

export type LoginResponse = AuthSessionResponse | MfaChallengeResponse;

export interface MfaSetupResponse {
  /** Base32 secret for manual entry. */
  secret: string;
  otpauthUrl: string;
  /** PNG data URL of the QR code. */
  qrDataUrl: string;
}

export interface MfaEnableResponse {
  /** Shown once. Each works one time if the authenticator app is lost. */
  recoveryCodes: string[];
}

export interface InvitationSummary {
  id: string;
  email: string;
  role: { id: string; name: string };
  expiresAt: string;
  createdAt: string;
}

export interface Paginated<T> {
  items: T[];
  total: number;
}

export type MemberStatus = 'ACTIVE' | 'SUSPENDED';

export interface TeamMember {
  userId: string;
  name: string;
  email: string;
  role: { id: string; name: string };
  status: MemberStatus;
  mfaEnabled: boolean;
  lastLoginAt: string | null;
  joinedAt: string | null;
}

export interface AuditEntry {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  actor: { id: string; name: string } | null;
  ipAddress: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface AuditPage {
  items: AuditEntry[];
  /** Pass as ?cursor= to load the next (older) page; null when there are no more. */
  nextCursor: string | null;
}

export interface RoleDetail {
  id: string;
  name: string;
  description: string;
  permissions: string[];
  isSystem: boolean;
  memberCount: number;
}

export interface OrganizationDetail {
  id: string;
  name: string;
  slug: string;
  plan: string;
  region: string;
  createdAt: string;
  memberCount: number;
}

export interface PermissionInfo {
  key: string;
  group: string;
  label: string;
}

export type CrmSegment = 'ENTERPRISE' | 'LEAD' | 'PARTNER' | 'AT_RISK';

export interface CrmContact {
  id: string;
  name: string;
  title: string;
  company: string;
  email: string;
  phone: string;
  segment: CrmSegment;
  stage: string;
  /** Annual recurring revenue, whole US dollars. */
  arr: number;
  ownerId: string | null;
  ownerName: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CrmNote {
  id: string;
  body: string;
  authorName: string | null;
  createdAt: string;
}

export interface CrmContactDetail extends CrmContact {
  notes: CrmNote[];
}

export interface CrmSummary {
  contacts: number;
  totalArr: number;
  bySegment: Record<CrmSegment, number>;
}

export type ProjectStatus = 'ACTIVE' | 'ON_HOLD' | 'COMPLETED' | 'ARCHIVED';
export type TaskStatus = 'BACKLOG' | 'IN_PROGRESS' | 'IN_REVIEW' | 'DONE';
export type TaskPriority = 'URGENT' | 'HIGH' | 'NORMAL';

export interface ProjectSummary {
  id: string;
  name: string;
  description: string;
  status: ProjectStatus;
  /** Calendar date, YYYY-MM-DD. */
  dueDate: string | null;
  taskCount: number;
  doneCount: number;
  createdAt: string;
}

export interface ProjectTask {
  id: string;
  projectId: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  assigneeId: string | null;
  assigneeName: string | null;
  dueDate: string | null;
  createdAt: string;
}

export interface ProjectDetail extends ProjectSummary {
  tasks: ProjectTask[];
}

export type InvoiceStatus = 'DRAFT' | 'SENT' | 'PAID' | 'VOID';
export type ExpenseCategory = 'SOFTWARE' | 'TRAVEL' | 'PAYROLL' | 'MARKETING' | 'OFFICE' | 'OTHER';

export interface Invoice {
  id: string;
  number: string;
  customer: string;
  description: string;
  /** Whole US cents. */
  amountCents: number;
  status: InvoiceStatus;
  /** Calendar dates, YYYY-MM-DD. */
  issuedOn: string;
  dueOn: string;
  paidOn: string | null;
  /** Derived: sent, unpaid and past its due date. */
  overdue: boolean;
}

export interface Expense {
  id: string;
  description: string;
  vendor: string;
  category: ExpenseCategory;
  amountCents: number;
  spentOn: string;
}

export interface FinanceSummary {
  paidCents: number;
  outstandingCents: number;
  overdueCents: number;
  expensesCents: number;
  /** Paid revenue minus expenses. Can be negative. */
  netCents: number;
}

export type DocumentCategory = 'POLICY' | 'CONTRACT' | 'REPORT' | 'NOTES' | 'OTHER';
export type DocumentStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

export interface DocumentSummary {
  id: string;
  title: string;
  category: DocumentCategory;
  status: DocumentStatus;
  authorName: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentDetail extends DocumentSummary {
  /** Plain text. */
  body: string;
}

export interface DashboardMonth {
  /** YYYY-MM */
  month: string;
  revenueCents: number;
  expensesCents: number;
}

export interface DashboardProject {
  id: string;
  name: string;
  /** Calendar date, YYYY-MM-DD. */
  dueDate: string | null;
  taskCount: number;
  doneCount: number;
  overdue: boolean;
}

/** GET /dashboard. A section is null when the member's role may not read that data. */
export interface DashboardResponse {
  finance: {
    summary: FinanceSummary;
    /** The last six calendar months, oldest first, including empty ones. */
    months: DashboardMonth[];
    overdueCount: number;
    /** Oldest due date first, at most 5. */
    overdueInvoices: Invoice[];
  } | null;
  crm: CrmSummary | null;
  projects: {
    activeCount: number;
    openTasks: number;
    doneTasks: number;
    overdueTasks: number;
    urgentTasks: number;
    /** Active projects, nearest due date first, at most 5. */
    upcoming: DashboardProject[];
  } | null;
  team: { members: number } | null;
  /** The latest 5 audit log entries. */
  activity: AuditPage['items'] | null;
}
