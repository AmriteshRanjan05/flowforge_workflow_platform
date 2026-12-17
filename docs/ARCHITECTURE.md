# Architecture — FlowForge

## 1. High-Level Architecture

```text
+-------------------------------------------------------------------+
|                     React + TypeScript + Vite                     |
|                   (Tailwind CSS, Router, API Client)              |
+---------------------------------+---------------------------------+
                                  | HTTPS / JSON + HttpOnly Cookie
                                  v
+-------------------------------------------------------------------+
|                   Express.js REST API (/api/v1)                   |
|  Security Middleware: Helmet, CORS, Rate Limit, Pino, Request ID  |
|  Auth & Tenant Middleware: requireAuth, requireOrgRole            |
|  ---------------------------------------------------------------  |
|  Modular Monolith Domains:                                        |
|   auth | users | organizations | memberships | workflows |        |
|   workflow-instances | comments | activity | notifications | dash |
+---------------------------------+---------------------------------+
                                  | Prisma Client (Parameterized SQL)
                                  v
+-------------------------------------------------------------------+
|                      MySQL 8.x (InnoDB)                           |
|  Multi-tenant shared schema keyed by organization_id              |
|  ACID transactions for stage transitions + audit logging          |
+-------------------------------------------------------------------+
```

## 2. Backend Module Structure (`backend/src/`)

```text
backend/
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.ts
├── src/
│   ├── config/          # env validation (Zod), logger (Pino), prisma client
│   ├── middleware/      # auth, tenant membership/RBAC, error handler, rate limits
│   ├── utils/           # AppError, asyncHandler, pagination, crypto/session helpers
│   ├── modules/
│   │   ├── auth/
│   │   ├── users/
│   │   ├── organizations/
│   │   ├── memberships/
│   │   ├── workflows/          # templates, stages, allowed transitions
│   │   ├── instances/          # workflow instances, assignments, transitions
│   │   ├── comments/
│   │   ├── activity/
│   │   ├── notifications/
│   │   └── dashboard/
│   ├── docs/            # OpenAPI 3.1 YAML + Swagger UI mount
│   ├── app.ts           # Express app factory (testable without listen)
│   └── server.ts        # HTTP entrypoint + graceful shutdown
└── tests/
    ├── unit/
    └── integration/     # Runs against real MySQL test database
```

Each module cleanly separates:
- `*.routes.ts` — Express router + middleware bindings
- `*.schemas.ts` — Zod input validation schemas
- `*.controller.ts` — HTTP request extraction and response formatting
- `*.service.ts` — Business rules, authorization invariants, transactions
- `*.repository.ts` — Prisma queries always constrained by `organizationId`

## 3. Frontend Structure (`frontend/src/`)

```text
frontend/src/
├── api/                 # Typed fetch client + per-domain API functions
├── context/             # AuthContext, OrganizationContext (active org)
├── components/
│   ├── ui/              # Button, Input, Modal, Badge, EmptyState, Alert, Pagination
│   └── layout/          # AppShell, Sidebar, Topbar, OrgSwitcher
├── pages/
│   ├── LoginPage.tsx
│   ├── RegisterPage.tsx
│   ├── WorkspacesPage.tsx
│   ├── DashboardPage.tsx
│   ├── TemplatesPage.tsx
│   ├── TemplateEditorPage.tsx
│   ├── TasksPage.tsx
│   ├── InstanceDetailPage.tsx
│   ├── ActivityPage.tsx
│   ├── TeamPage.tsx
│   └── SettingsPage.tsx
└── tests/
```

## 4. Multi-Tenancy & Request Flow
1. Every tenant-scoped endpoint lives under `/api/v1/orgs/:orgId/...`.
2. `requireAuth` validates the `HttpOnly` session cookie against `sessions` (hashed token lookup, expiration check) and attaches `req.user`.
3. `requireOrgMembership` queries `memberships` for `(userId, orgId)`. Non-members receive `403 Forbidden` (never leaking tenant data).
4. `requireOrgRole(...)` checks `Owner` / `Admin` / `Member`.
5. Repository methods require `organizationId` as an explicit parameter and filter every `findFirst` / `updateMany` / query by `{ id, organizationId }`.

## 5. Transactional State Machine Flow
When transitioning a `WorkflowInstance` from stage `A` to stage `B`:
1. Begin `prisma.$transaction`.
2. Load the instance scoped to `organizationId`, along with its `template` and current `stage`.
3. Query `StageTransition` where `templateId`, `fromStageId = currentStageId`, `toStageId = requestedStageId`.
4. If no transition exists -> abort with `400/409 INVALID_TRANSITION`.
5. Verify actor's org role is included in `allowedRoles` (or Admin/Owner override if configured).
6. Update `WorkflowInstance.currentStageId` (and `completedAt` if `toStage.isTerminal`).
7. Insert `ActivityEvent` (`INSTANCE_STAGE_CHANGED`) and `Notification` (if assigned user != actor) in the same transaction.
8. Commit.
