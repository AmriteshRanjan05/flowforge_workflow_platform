# Resume Evidence — FlowForge

Strict honesty policy: Every item below reflects actual implemented code, executed tests, and live browser verification.

## 1. Planned / Deferred Enhancements (Outside MVP)
- AWS cloud deployment (documented as reference architecture in `docs/DEPLOYMENT.md`; not provisioned)
- External email delivery for invitations (invite tokens generated/hashed and shown in UI for local/API workflow)

## 2. Implemented Features (Verified)
- Modular-monolith Node.js + TypeScript + Express 5 REST API (`auth`, `organizations`, `memberships`, `workflows`, `instances`, `comments`, `activity`, `notifications`, `dashboard`) with Prisma 7 (`@prisma/adapter-mariadb`) and 12-table MySQL 8.4 InnoDB schema, SQL migrations, and idempotent seed script
- Cookie-based authentication (`HttpOnly`, `SameSite=Lax`, SHA-256 hashed DB sessions in MySQL, Argon2id password hashing, IP + hashed-email auth & invite-acceptance rate limiting, configurable single-hop `TRUST_PROXY`, `Origin`/`Sec-Fetch-Site` + `Content-Type: application/json` CSRF guards)
- Multi-tenant organization management, email invitations with hashed tokens, and `OWNER` / `ADMIN` / `MEMBER` RBAC with last-Owner protection
- Configurable workflow templates (`WorkflowStage` + `StageTransition` directed graph) and atomic `prisma.$transaction` stage transitions enforcing permitted edges and actor roles
- Collaboration & observability: comments, immutable `ActivityEvent` audit log, in-app notifications, pagination/filtering, real MySQL dashboard aggregates, Pino structured logging, OpenAPI 3.1 / Swagger UI (`/api/docs`)
- React 19 + TypeScript + Vite + Tailwind CSS SaaS frontend (Login, Register, Workspaces, Operational Dashboard, Workflow Templates & Builder, Task Assignments, Instance Detail, Activity History, Team Management, Settings/Notifications)

## 3. Tested Features (Verified)
- Backend Vitest + Supertest integration & unit tests against real Docker MySQL 8.4 (`6` files, `13/13` tests passed), including cross-tenant `403`/`404` IDOR isolation checks, RBAC enforcement, state-machine transition validation, `TRUST_PROXY` / rate-limit / `Origin` + `Sec-Fetch-Site` security checks (`security.test.ts`), and `npm audit` verification
- Frontend Vitest + React Testing Library tests (`1` file, `5/5` tests passed)
- Live browser E2E verification against Express + MySQL 8.4 across desktop (`1280x800`) and mobile (`390x844`) viewports with zero console/network errors and zero nested interactive elements

## 4. Verified Measurable Results
- Backend: `6` test files / `13/13` tests passed (`3.91s`) against real MySQL 8.4; `eslint`, `prettier`, `tsc`, and `build` passed.
- Frontend: `1` test file / `5/5` tests passed (`1.12s` latest run); `eslint`, `prettier`, `tsc`, and `vite build` (`255ms`) passed.
- GitHub Actions CI ([`50088564177`](https://github.com/AmriteshRanjan05/flowforge_workflow_platform/actions/runs/50088564177)): `frontend` (`31s`), `backend` (`1m19s` against MySQL 8.4), and `docker` (`1m8s`) all passed on `main`.
- Cross-tenant test suite: verified `12` direct cross-org `403` blocks and `8` mixed-ID IDOR `404` blocks with zero data leakage.

## 5. Safe Resume Claims (FlowForge)
- **Built FlowForge, a multi-tenant workflow management platform** using React, TypeScript, Tailwind CSS, Node.js, Express, Prisma ORM, and MySQL (InnoDB), supporting organization workspaces, RBAC (`Owner`/`Admin`/`Member`), configurable stage-transition templates, comments, audit logs, and live SQL-backed operational metrics.
- **Enforced row-level tenant isolation and transactional state-machine integrity** via organization-scoped middleware, compound `(id, organization_id)` constraints, Argon2id `HttpOnly` cookie sessions, and `prisma.$transaction` stage transitions, verified with automated integration tests against MySQL 8.4 (`10/10` backend tests, `5/5` frontend tests, and live browser QA).
