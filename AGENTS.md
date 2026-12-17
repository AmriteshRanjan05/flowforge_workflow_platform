# AGENTS.md — FlowForge (`flowforge-workflow-platform`)

Permanent engineering and workflow instructions for every AI session working in this repository.

## 1. Repository Identity & Scope
- **Product:** FlowForge — Multi-Tenant Workflow Management Platform.
- **Repository boundary:** This directory is an independent Git repository (`main` branch). Never merge it with `nexus-resource-booking` or put both inside one Git repo.
- **Unrelated repo rule:** Never touch `/Users/amriteshranjan/Projects/sop-workflow-platform`.
- **Target industries:** Cross-industry (IT service management, employee onboarding, project management, customer support, university administration, approvals). Never design specifically for restaurants.

## 2. Session Resumption Protocol
Before writing or editing code in any session:
1. Read `../WORKSPACE_CONTEXT.md`
2. Read `../BUILD_ROADMAP.md`
3. Read this `AGENTS.md`
4. Read `docs/PROJECT_BRIEF.md`
5. Read `docs/BUILD_STATUS.md`
6. Read `docs/DECISIONS.md`
7. Check `git status` and `git log -n 10 --oneline`
8. Resume strictly from the exact next incomplete task in `docs/BUILD_STATUS.md`.

## 3. Technology Stack & Constraints
- **Frontend:** React, TypeScript, Vite, Tailwind CSS, React Router, Lucide icons, Vitest + React Testing Library.
- **Backend:** Node.js, TypeScript, Express.js, Prisma ORM (`mysql`), Zod, Argon2 (`argon2`), Helmet, CORS, `express-rate-limit`, Pino (`pino` / `pino-http`), Swagger UI (`swagger-ui-express`), Vitest + Supertest.
- **Database:** MySQL 8.x (InnoDB).
- Do not introduce extra frameworks (e.g., NestJS, Redux, GraphQL) without recording a concrete justification in `docs/DECISIONS.md`.

## 4. Architecture & Code Quality Rules
- **Modular monolith layout:** `auth`, `users`, `organizations`, `memberships`, `workflows`, `workflow-instances`, `comments`, `activity`, `notifications`, `dashboard`.
- **Layered separation:** `routes` -> `controllers` -> `services` -> `repositories` (Prisma), plus `schemas` (Zod), `middleware`, and `utils`.
- **Frontend discipline:** Keep business logic and raw fetch calls out of presentational components; use typed API client modules and reusable UI primitives.
- **Error format:** Return consistent JSON errors `{ "error": { "code": "...", "message": "...", "details": ..., "requestId": "..." } }` with zero stack traces leaked to clients.
- **Collections:** Support explicit pagination (`page`, `limit` / `total`, `totalPages`) and validated filtering.

## 5. Multi-Tenant Security & Data Integrity Rules (Non-Negotiable)
- **Tenant scoping:** Every organization-owned table MUST carry `organization_id` with an indexed foreign key.
- **Server-side enforcement:** Resolve user identity (`requireAuth`) and organization membership + role (`requireOrgRole`) in backend middleware on every `/api/v1/orgs/:orgId/...` route. Never trust client-supplied `userId` or skip `organizationId` filtering in repository queries.
- **IDOR defense:** Lookups of tenant-owned records must constrain by BOTH `id` AND `organizationId` (using compound keys or `findFirst({ where: { id, organizationId } })`).
- **State machine integrity:** Stage transitions on `WorkflowInstance` must execute inside `prisma.$transaction(...)`, verify the transition exists in `StageTransition` for the template, verify the actor's role is permitted, update the stage, and record an `ActivityEvent` atomically.
- **Secrets:** Never commit `.env`, secrets, tokens, or PII logs. Keep `.env.example` placeholder-only.

## 6. Testing & Verification Rules
- Never mark a task complete or report tests passing without running them after the final edit.
- Cross-tenant isolation and state transition rules MUST be tested against a real MySQL test database (`flowforge_test`), not mocks only.
- Never delete or weaken tests to make CI pass.
- Update `docs/BUILD_STATUS.md`, `docs/LEARNING_NOTES.md`, and `docs/RESUME_EVIDENCE.md` at the end of every phase.
