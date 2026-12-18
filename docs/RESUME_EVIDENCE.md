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
- Backend Vitest + Supertest integration & unit tests against real Docker MySQL 8.4 (`7` files, `14/14` tests passed), including cross-tenant `403`/`404` IDOR isolation checks, RBAC enforcement, state-machine transition validation, DB constraints & atomic rollback invariants (`constraintsAndTransactions.test.ts`), `TRUST_PROXY` / rate-limit / `Origin` + `Sec-Fetch-Site` security checks (`security.test.ts`), and `npm audit` verification
- Frontend Vitest + React Testing Library tests (`1` file, `5/5` tests passed)
- Reproducible Playwright Chromium E2E + `@axe-core/playwright` accessibility suite (`2/2` passed against live Express + Vite preview + MySQL 8.4 with zero mocked APIs), verifying multi-tenant lifecycle, reload persistence, cross-org `403`, logout session invalidation, and zero serious/critical accessibility violations
- Phase 13A cloud-readiness controls (`cloudConfig.test.ts`, `flowforge-migrator` Docker build + real-MySQL `prisma migrate deploy` execution check, production demo-seed guard, and relative `/api/v1` Vite build)
- Phase 13B-2 API abuse & HTTP security hardening (`tests/unit/securityControls.test.ts` `6/6` and expanded `tests/integration/security.test.ts` `5/5`: RFC 7239 `Forwarded` right-to-left IP extraction, per-user/org rate limits on authenticated routes, production Swagger CSP gating, `413 PAYLOAD_TOO_LARGE`, and `30s` HTTP `requestTimeout`)

## 4. Verified Measurable Results
- Backend: `9` test files / `27/27` tests passed (`5.76s`) against real MySQL 8.4; `eslint`, `prettier`, `tsc`, and `build` passed.
- Frontend: `1` test file / `5/5` tests passed (`1.17s`); `eslint`, `tsc`, and `vite build` passed.
- Playwright + Axe E2E: `2/2` Chromium tests passed (`7.2s`) end-to-end against real MySQL 8.4.
- Trivy (`0.77.0`) scans: `trivy fs` (`0` secrets, `0` frontend CVEs, `0` `backend/Dockerfile` misconfigs, `effect@3.20.0` `CVE-2026-121707` in CLI/lockfile + `frontend/Dockerfile` root `USER DS-0002`); `trivy image flowforge-backend:phase13b2b` (`845MB`, **`0` HIGH/CRITICAL CVEs** across Alpine `3.25.1` and runtime `app/node_modules/*` after `runner` CLI/devOptional cleanup, verified live against MySQL).
- Docker targets: `flowforge-backend` (`--target runner`, `1.3GB`), `flowforge-migrator` (`--target migrator`, `1.63GB`), and `flowforge-frontend` (`76.4MB`) built cleanly; migrator verified against `flowforge_test` MySQL.
- GitHub Actions CI (`main` merge `35bf93a`, run [`50157602147`](https://github.com/AmriteshRanjan05/flowforge_workflow_platform/actions/runs/50157602147)): `backend` (`55s`), `frontend` (`24s`), `e2e` (`1m53s`, Playwright + Axe), and `docker` (`2m20s`, including `flowforge-migrator` MySQL check) all **`success`**.
- Cross-tenant test suite: verified `12` direct cross-org `403` blocks and `8` mixed-ID IDOR `404` blocks with zero data leakage.

## 5. Safe Resume Claims (FlowForge)
- **Built FlowForge, a multi-tenant workflow management platform** using React, TypeScript, Tailwind CSS, Node.js, Express, Prisma ORM, and MySQL (InnoDB), supporting organization workspaces, RBAC (`Owner`/`Admin`/`Member`), configurable stage-transition templates, comments, audit logs, and live SQL-backed operational metrics.
- **Enforced row-level tenant isolation and transactional state-machine integrity** via organization-scoped middleware, compound `(id, organization_id)` constraints, Argon2id `HttpOnly` cookie sessions, and `prisma.$transaction` stage transitions, verified with automated integration tests against MySQL 8.4 (`10/10` backend tests, `5/5` frontend tests, and live browser QA).
