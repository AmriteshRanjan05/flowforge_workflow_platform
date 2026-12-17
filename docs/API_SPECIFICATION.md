# API Specification Overview — FlowForge

Base URL: `/api/v1` (OpenAPI 3.1 served at `/api/docs` once implemented in Phase 2).

## Conventions
- **Auth:** `HttpOnly` cookie (`flowforge_session`).
- **Success Response:** `{ "data": ..., "meta"?: { "page": 1, "limit": 20, "total": 42, "totalPages": 3 } }`
- **Error Response:** `{ "error": { "code": "FORBIDDEN", "message": "...", "details"?: ..., "requestId": "..." } }`

## Endpoints

### Health & OpenAPI
- `GET /api/v1/health` — Verifies API uptime and MySQL connectivity.
- `GET /api/docs` — Interactive Swagger UI.
- `GET /api/docs.json` — OpenAPI 3.1 JSON specification.

### Authentication & Current User
- `POST /auth/register` — Register user (Argon2 hash, sets session cookie).
- `POST /auth/login` — Authenticate user (sets session cookie).
- `POST /auth/logout` — Revoke current session and clear cookie.
- `GET /auth/me` — Return current authenticated user and their organization memberships.

### Organizations & Membership
- `POST /orgs` — Create organization (creator becomes `OWNER`).
- `GET /orgs` — List organizations the authenticated user belongs to.
- `GET /orgs/:orgId` — Get organization details (`Member+`).
- `PATCH /orgs/:orgId` — Update organization name/settings (`Owner` / `Admin`).
- `GET /orgs/:orgId/members` — List members with pagination (`Member+`).
- `GET /orgs/:orgId/invitations` — List invitations (`Owner` / `Admin`).
- `POST /orgs/:orgId/invitations` — Create invitation (`Owner` / `Admin`).
- `DELETE /orgs/:orgId/invitations/:invitationId` — Revoke invitation (`Owner` / `Admin`).
- `POST /invitations/:token/accept` — Accept invitation for authenticated user.
- `PATCH /orgs/:orgId/members/:membershipId` — Update member role (`Owner`).
- `DELETE /orgs/:orgId/members/:membershipId` — Remove member (`Owner` / `Admin`).

### Workflow Templates (`/orgs/:orgId/workflows`)
- `GET /orgs/:orgId/workflows` — Paginated/filtered list (`status`, `search`).
- `POST /orgs/:orgId/workflows` — Create template with stages and transitions (`Owner` / `Admin`).
- `GET /orgs/:orgId/workflows/:workflowId` — Template details with stages & transitions (`Member+`).
- `PATCH /orgs/:orgId/workflows/:workflowId` — Update name, description, stages/transitions (`Owner` / `Admin`).
- `PATCH /orgs/:orgId/workflows/:workflowId/status` — Activate or archive template (`Owner` / `Admin`).

### Workflow Instances (`/orgs/:orgId/instances`)
- `GET /orgs/:orgId/instances` — Paginated list with filters (`templateId`, `stageId`, `assigneeId`, `priority`, `overdue`, `search`).
- `POST /orgs/:orgId/instances` — Create instance on an active template (`Member+`).
- `GET /orgs/:orgId/instances/:instanceId` — Instance details, allowed next transitions, comments, recent history (`Member+`).
- `PATCH /orgs/:orgId/instances/:instanceId` — Update title, description, priority, due date, assignee (`Member+` subject to role/ownership rules).
- `POST /orgs/:orgId/instances/:instanceId/transition` — Transactional stage transition (`{ toStageId, note? }`).

### Comments, Activity, Notifications, Dashboard
- `GET /orgs/:orgId/instances/:instanceId/comments` — List comments (`Member+`).
- `POST /orgs/:orgId/instances/:instanceId/comments` — Add comment + audit event (`Member+`).
- `GET /orgs/:orgId/activity` — Paginated organization audit log (`Member+`).
- `GET /orgs/:orgId/notifications` — Current user's notifications in org (`Member+`).
- `POST /orgs/:orgId/notifications/read-all` — Mark all notifications read (`Member+`).
- `PATCH /orgs/:orgId/notifications/:notificationId/read` — Mark notification read (`Member+`).
- `GET /orgs/:orgId/dashboard` — Real MySQL aggregates: `totalInstances`, `pendingCount`, `completedCount`, `overdueCount`, `byStage`/`byStatus`, `recentActivity`.
