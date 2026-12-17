import type {
  ActivityEventItem,
  CommentItem,
  DashboardSummary,
  HealthData,
  InvitationItem,
  NotificationItem,
  OrgMember,
  OrgRole,
  OrganizationSummary,
  Priority,
  TemplateStatus,
  UserProfile,
  WorkflowInstance,
  WorkflowTemplate,
} from "../types/api";
import { apiRequest } from "./http";

function toQueryString(params: Record<string, string | number | undefined>): string {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") {
      qs.set(key, String(value));
    }
  }
  const str = qs.toString();
  return str ? `?${str}` : "";
}

export const healthApi = {
  check: () => apiRequest<HealthData>("/health"),
};

export const authApi = {
  register: (payload: { email: string; name: string; password: string }) =>
    apiRequest<{ user: UserProfile; organizations: OrganizationSummary[] }>("/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  login: (payload: { email: string; password: string }) =>
    apiRequest<{ user: UserProfile; organizations: OrganizationSummary[] }>("/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  logout: () =>
    apiRequest<{ loggedOut: boolean }>("/auth/logout", {
      method: "POST",
    }),
  me: () => apiRequest<{ user: UserProfile; organizations: OrganizationSummary[] }>("/auth/me"),
};

export const orgsApi = {
  list: () => apiRequest<OrganizationSummary[]>("/orgs"),
  create: (payload: { name: string; slug?: string }) =>
    apiRequest<OrganizationSummary>("/orgs", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  get: (orgId: string) => apiRequest<OrganizationSummary>(`/orgs/${orgId}`),
  update: (orgId: string, payload: { name: string }) =>
    apiRequest<OrganizationSummary>(`/orgs/${orgId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  acceptInvitation: (token: string) =>
    apiRequest<{ organization: { id: string; name: string; slug: string } }>(
      `/invitations/${encodeURIComponent(token)}/accept`,
      { method: "POST" },
    ),
};

export const membersApi = {
  list: (
    orgId: string,
    params: { page?: number; limit?: number; search?: string; role?: OrgRole } = {},
  ) => apiRequest<OrgMember[]>(`/orgs/${orgId}/members${toQueryString(params)}`),
  updateRole: (orgId: string, membershipId: string, role: OrgRole) =>
    apiRequest<OrgMember>(`/orgs/${orgId}/members/${membershipId}`, {
      method: "PATCH",
      body: JSON.stringify({ role }),
    }),
  remove: (orgId: string, membershipId: string) =>
    apiRequest<{ removed: boolean }>(`/orgs/${orgId}/members/${membershipId}`, {
      method: "DELETE",
    }),
  listInvitations: (orgId: string) => apiRequest<InvitationItem[]>(`/orgs/${orgId}/invitations`),
  invite: (orgId: string, payload: { email: string; role: "ADMIN" | "MEMBER" }) =>
    apiRequest<{ invitation: InvitationItem; inviteToken: string }>(`/orgs/${orgId}/invitations`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  revokeInvitation: (orgId: string, invitationId: string) =>
    apiRequest<InvitationItem>(`/orgs/${orgId}/invitations/${invitationId}`, {
      method: "DELETE",
    }),
};

export interface WorkflowPayload {
  name: string;
  description?: string;
  status?: "DRAFT" | "ACTIVE";
  stages: Array<{ name: string; position: number; isInitial: boolean; isTerminal: boolean }>;
  transitions: Array<{ fromStageName: string; toStageName: string; allowedRoles: OrgRole[] }>;
}

export const workflowsApi = {
  list: (
    orgId: string,
    params: { page?: number; limit?: number; status?: TemplateStatus; search?: string } = {},
  ) => apiRequest<WorkflowTemplate[]>(`/orgs/${orgId}/workflows${toQueryString(params)}`),
  get: (orgId: string, workflowId: string) =>
    apiRequest<WorkflowTemplate>(`/orgs/${orgId}/workflows/${workflowId}`),
  create: (orgId: string, payload: WorkflowPayload) =>
    apiRequest<WorkflowTemplate>(`/orgs/${orgId}/workflows`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  update: (
    orgId: string,
    workflowId: string,
    payload: {
      name?: string;
      description?: string | null;
      stages?: WorkflowPayload["stages"];
      transitions?: WorkflowPayload["transitions"];
    },
  ) =>
    apiRequest<WorkflowTemplate>(`/orgs/${orgId}/workflows/${workflowId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  updateStatus: (orgId: string, workflowId: string, status: TemplateStatus) =>
    apiRequest<WorkflowTemplate>(`/orgs/${orgId}/workflows/${workflowId}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),
};

export const instancesApi = {
  list: (
    orgId: string,
    params: {
      page?: number;
      limit?: number;
      templateId?: string;
      assigneeId?: string;
      priority?: Priority;
      completed?: "true" | "false";
      overdue?: "true" | "false";
      search?: string;
    } = {},
  ) => apiRequest<WorkflowInstance[]>(`/orgs/${orgId}/instances${toQueryString(params)}`),
  get: (orgId: string, instanceId: string) =>
    apiRequest<WorkflowInstance>(`/orgs/${orgId}/instances/${instanceId}`),
  create: (
    orgId: string,
    payload: {
      templateId: string;
      title: string;
      description?: string;
      priority: Priority;
      dueAt?: string | null;
      assigneeId?: string | null;
    },
  ) =>
    apiRequest<WorkflowInstance>(`/orgs/${orgId}/instances`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  update: (
    orgId: string,
    instanceId: string,
    payload: {
      title?: string;
      description?: string | null;
      priority?: Priority;
      dueAt?: string | null;
      assigneeId?: string | null;
    },
  ) =>
    apiRequest<WorkflowInstance>(`/orgs/${orgId}/instances/${instanceId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  transition: (orgId: string, instanceId: string, payload: { toStageId: string; note?: string }) =>
    apiRequest<WorkflowInstance>(`/orgs/${orgId}/instances/${instanceId}/transition`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};

export const commentsApi = {
  list: (orgId: string, instanceId: string, params: { page?: number; limit?: number } = {}) =>
    apiRequest<CommentItem[]>(
      `/orgs/${orgId}/instances/${instanceId}/comments${toQueryString(params)}`,
    ),
  create: (orgId: string, instanceId: string, body: string) =>
    apiRequest<CommentItem>(`/orgs/${orgId}/instances/${instanceId}/comments`, {
      method: "POST",
      body: JSON.stringify({ body }),
    }),
};

export const activityApi = {
  list: (
    orgId: string,
    params: { page?: number; limit?: number; instanceId?: string; eventType?: string } = {},
  ) => apiRequest<ActivityEventItem[]>(`/orgs/${orgId}/activity${toQueryString(params)}`),
};

export const notificationsApi = {
  list: (
    orgId: string,
    params: { page?: number; limit?: number; unreadOnly?: "true" | "false" } = {},
  ) => apiRequest<NotificationItem[]>(`/orgs/${orgId}/notifications${toQueryString(params)}`),
  markRead: (orgId: string, notificationId: string) =>
    apiRequest<NotificationItem>(`/orgs/${orgId}/notifications/${notificationId}/read`, {
      method: "PATCH",
    }),
  markAllRead: (orgId: string) =>
    apiRequest<{ updatedCount: number }>(`/orgs/${orgId}/notifications/read-all`, {
      method: "POST",
    }),
};

export const dashboardApi = {
  get: (orgId: string) => apiRequest<DashboardSummary>(`/orgs/${orgId}/dashboard`),
};
