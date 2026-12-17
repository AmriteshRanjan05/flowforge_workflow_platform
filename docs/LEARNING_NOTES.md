# Learning Notes & Interview Guide — FlowForge

This document explains the core backend and database concepts implemented in FlowForge (Phases 1–2) so every architectural choice is interview-defensible.

---

## 1. Multi-Tenancy (Shared Schema with `organization_id`)
- **Problem solved:** Multiple organizations use one deployed application without ever reading or mutating another tenant's data.
- **Underlying concept:** Shared-database, shared-schema row-level isolation where every tenant-owned table (`memberships`, `workflow_templates`, `workflow_stages`, `stage_transitions`, `workflow_instances`, `comments`, `activity_events`, `notifications`) stores an indexed `organization_id` foreign key.
- **Why chosen:** Simple schema migrations, shared connection pooling, and low operational cost compared to database-per-tenant, while compound unique constraints (`@@unique([id, organizationId])`) and explicit `{ id, organizationId }` predicates prevent IDOR.
- **Alternatives:** Database-per-tenant (stronger physical isolation, expensive migrations/pooling) or schema-per-tenant (more common in PostgreSQL than MySQL).
- **Failure scenario:** A developer queries `findUnique({ where: { id: instanceId } })` forgetting `organizationId`, allowing a valid token in Org A to inspect Org B's UUID. Mitigation: `requireOrgMembership` middleware + repository functions always taking `organizationId` and running explicit cross-tenant integration tests (`tests/integration/tenantIsolation.test.ts`).
- **Interview question:** *"How do you prevent Insecure Direct Object Reference (IDOR) in a multi-tenant REST API?"*
- **Check your understanding:** Trace what happens in `instances.repository.ts` if `Org A`'s owner sends `Org B`'s `instanceId` inside `/api/v1/orgs/:orgAId/instances/:instBId`.

## 2. Authentication vs. Authorization & Cookie Sessions
- **Problem solved:** Verifying *who* the caller is (`requireAuth`) separately from *what they may do inside an organization* (`requireOrgMembership` + `requireOrgRole`).
- **Underlying concept:** `argon2id` password hashing (memory-hard against GPU cracking) + cryptographically random 32-byte session tokens stored as SHA-256 hashes in MySQL `sessions` and delivered in `HttpOnly`, `SameSite=Lax` cookies.
- **Why chosen:** Unlike JWTs stored in `localStorage`, `HttpOnly` cookies cannot be read by XSS scripts, and DB-backed sessions can be revoked immediately on `POST /auth/logout` or role changes.
- **Alternatives:** Stateless JWT + short-lived refresh rotation (reduces DB reads, harder immediate revocation).
- **Failure scenario:** Returning `passwordHash` in user projections or forgetting `expiresAt <= new Date()` check. Mitigation: explicit `select` clauses in `auth.repository.ts` and `sessions.expiresAt` validation in `requireAuth`.
- **Interview question:** *"Why store `hashToken(sessionToken)` in MySQL instead of the raw session cookie value?"*

## 3. Express Middleware & Request Pipeline
- **Problem solved:** Cross-cutting concerns (request IDs, Helmet security headers, CORS, JSON parsing, structured logging, auth, tenant RBAC, centralized errors) without duplicating boilerplate in every controller.
- **Underlying concept:** Composable middleware functions (`requestIdMiddleware` -> `helmet` -> `cors` -> `cookieParser` -> `pinoHttp` -> route-level `requireAuth` -> `requireOrgMembership` -> `requireOrgRole(...)` -> controller -> `errorHandler`).
- **Why chosen:** Enforces security and consistent `{ error: { code, message, requestId } }` responses uniformly across all endpoints without leaking stack traces.
- **Failure scenario:** Leaving Swagger UI under strict default Helmet CSP breaks Swagger's inline script/styles; resolved by scoping CSP removal strictly to `/api/docs`.

## 4. Database Normalization, Prisma 7 & Migrations
- **Problem solved:** Avoiding brittle JSON blobs for workflow structure and keeping schema evolution reproducible across dev, test, and CI.
- **Underlying concept:** `WorkflowTemplate` -> `WorkflowStage` (ordered positions, `isInitial`, `isTerminal`) -> `StageTransition` (`fromStageId -> toStageId`, `allowedRoles`), managed via Prisma `7.10.1` (`prisma.config.ts` + `@prisma/adapter-mariadb`) and SQL migrations (`prisma/migrations/20261217141544_init`).
- **Why chosen:** Foreign keys guarantee `WorkflowInstance.currentStageId` always points to a real stage, and `workflows.service.ts` blocks replacing stages when instances already exist (`409 TEMPLATE_IN_USE`).
- **Failure scenario:** Running `prisma migrate dev` without `prisma generate` leaves stale generated client types; MySQL 8.4 `caching_sha2_password` over non-TLS TCP requires `allowPublicKeyRetrieval: true` in `PrismaMariaDb`.

## 5. Transactional State Machines & Audit Integrity
- **Problem solved:** Ensuring a stage change never updates the workflow instance without also recording the `ActivityEvent` and `Notification`.
- **Underlying concept:** Wrapping validation + update + audit write inside `prisma.$transaction(async (tx) => { ... })`.
- **Why chosen:** Guarantees atomicity (all succeed or all roll back) and enforces the directed transition graph + role check (`allowedRoles`) on the server rather than trusting client status strings.
- **Interview question:** *"Why validate stage transitions inside a database transaction on the backend instead of sending `{ status: 'Completed' }` from React?"*

## 6. Modular Monolith & Reusable Backend Structure
- **Problem solved:** Keeping code maintainable and testable as domain count grows (10 modules).
- **Underlying concept:** Domain folders (`auth`, `organizations`, `memberships`, `workflows`, `instances`, `comments`, `activity`, `notifications`, `dashboard`) split into `routes -> controller -> service -> repository` plus shared `schemas`, `middleware`, `utils`.
- **Why chosen:** `createApp()` exports the Express app without binding a port (`server.ts` calls `app.listen`), enabling fast Supertest integration tests against real MySQL.
