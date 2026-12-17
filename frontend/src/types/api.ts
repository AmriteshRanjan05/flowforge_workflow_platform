export type OrgRole = "OWNER" | "ADMIN" | "MEMBER";
export type TemplateStatus = "DRAFT" | "ACTIVE" | "ARCHIVED";
export type Priority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
    requestId?: string;
  };
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  unreadCount?: number;
}

export interface ApiSuccess<T> {
  data: T;
  meta?: PaginationMeta;
}

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  createdAt?: string;
}

export interface OrganizationSummary {
  id: string;
  name: string;
  slug: string;
  role: OrgRole;
  membershipId: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface HealthData {
  status: "ok" | "degraded";
  service: string;
  database: "up" | "down";
  timestamp: string;
}

export interface OrgMember {
  id: string;
  userId: string;
  name: string;
  email: string;
  role: OrgRole;
  createdAt: string;
}

export interface InvitationItem {
  id: string;
  email: string;
  role: OrgRole;
  status: "PENDING" | "ACCEPTED" | "REVOKED" | "EXPIRED";
  expiresAt: string;
  createdAt: string;
  invitedBy?: { id: string; name: string; email: string };
}

export interface WorkflowStage {
  id: string;
  name: string;
  position: number;
  isInitial: boolean;
  isTerminal: boolean;
}

export interface StageTransition {
  id: string;
  fromStageId: string;
  toStageId: string;
  allowedRoles: OrgRole[];
  fromStage?: { id: string; name: string; position: number };
  toStage?: { id: string; name: string; position: number };
}

export interface WorkflowTemplate {
  id: string;
  organizationId: string;
  name: string;
  description: string | null;
  status: TemplateStatus;
  createdAt: string;
  updatedAt: string;
  stages: WorkflowStage[];
  transitions?: StageTransition[];
  _count?: { instances: number };
}

export interface WorkflowInstance {
  id: string;
  organizationId: string;
  title: string;
  description: string | null;
  priority: Priority;
  dueAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  template: {
    id: string;
    name: string;
    status?: TemplateStatus;
    stages?: WorkflowStage[];
  };
  currentStage: {
    id: string;
    name: string;
    position: number;
    isTerminal: boolean;
  };
  assignee: { id: string; name: string; email: string } | null;
  createdBy: { id: string; name: string; email: string };
  availableTransitions?: Array<{
    id: string;
    toStage: { id: string; name: string; position: number; isTerminal: boolean };
  }>;
}

export interface CommentItem {
  id: string;
  instanceId: string;
  body: string;
  createdAt: string;
  author: { id: string; name: string; email: string };
}

export interface ActivityEventItem {
  id: string;
  eventType: string;
  metadata: Record<string, unknown>;
  createdAt: string;
  actor: { id: string; name: string; email: string };
  instance: { id: string; title: string } | null;
}

export interface NotificationItem {
  id: string;
  instanceId: string | null;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface DashboardSummary {
  metrics: {
    totalInstances: number;
    pendingCount: number;
    completedCount: number;
    overdueCount: number;
    activeTemplatesCount: number;
    membersCount: number;
  };
  byStatus: Array<{ status: string; count: number }>;
  byStage: Array<{ stageId: string; stageName: string; isTerminal: boolean; count: number }>;
  byPriority: Array<{ priority: Priority; count: number }>;
  recentActivity: ActivityEventItem[];
}
