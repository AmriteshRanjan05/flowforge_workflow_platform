# Test Plan — FlowForge

## 1. Test Environments
- **Backend Unit Tests:** Vitest (validation schemas, state-transition rule helpers, pagination utilities, error formatting).
- **Backend Integration Tests:** Vitest + Supertest connected to real MySQL (`flowforge_test`) with clean schema migration and per-test truncation/isolation.
- **Frontend Tests:** Vitest + React Testing Library + MSW or controlled API client mocks for UI state, validation, error states, and component rendering.

## 2. Required Test Scenarios
1. **Authentication:** registration, duplicate email rejection, login success/failure, password hash never returned, logout invalidates session, expired session rejected, rate-limit behavior.
2. **Authorization (RBAC):** Member blocked from creating templates or inviting users (`403`); Admin can manage templates and invite Members; Owner can manage roles; unauthenticated requests rejected (`401`).
3. **Cross-Tenant Isolation (Critical):**
   - User A in Org 1 cannot list, read, update, transition, comment on, or view dashboard/audit of Org 2 (`403`/`404`).
   - Supplying Org 1's ID in URL with Org 2's `instanceId` or `workflowId` fails (`404`) and reveals zero data.
4. **Workflow Templates & State Machine:**
   - Reject creating instance on `DRAFT` or `ARCHIVED` template.
   - Allow valid configured transition (`fromStage -> toStage`) for allowed role.
   - Reject invalid/unconfigured jump transition (`400`/`409`).
   - Reject transition by disallowed role (`403`).
   - Verify terminal stage sets `completedAt` and writes `ActivityEvent` atomically.
5. **Collaboration, Pagination, Filtering, Dashboard:**
   - Comment creation writes comment + `ActivityEvent`.
   - `page`, `limit`, `search`, `assigneeId`, `overdue` filters return accurate totals.
   - Dashboard KPIs match actual MySQL counts.
6. **Database Constraints & Error Handling:**
   - Duplicate org slug or duplicate stage position rejected cleanly without leaking stack traces.

## 3. Execution Log
- **Phase 1 (2026-12-17):**
  - Backend baseline (`tests/health.test.ts`): `2/2` passed; frontend baseline (`src/tests/App.test.tsx`): `2/2` passed.
- **Phase 2 (2026-12-17):**
  - Backend (`vitest run` against real Docker `mysql:8.4` `flowforge_test`): `5` test files (`tests/unit/utils.test.ts`, `tests/integration/health.test.ts`, `tests/integration/authAndRbac.test.ts`, `tests/integration/tenantIsolation.test.ts`, `tests/integration/workflowsAndInstances.test.ts`), `10/10` tests passed:
    - Unit utilities (pagination metadata, org slugify, Argon2id hash/verify, SHA-256 token hash): `3/3` passed.
    - Baseline health & OpenAPI (`/api/v1/health`, `/api/docs.json`, `/api/docs/`, structured 404): `3/3` passed.
    - Auth, org creation, invitations, last-Owner protection, and RBAC (`Owner`/`Admin`/`Member`): `2/2` passed.
    - Cross-tenant isolation (12 direct cross-org 403 checks + 8 mixed-ID IDOR 404 checks with zero data leakage): `1/1` passed.
    - Workflow graph validation, DRAFT instance rejection, stage transition state machine & role gates, terminal `completedAt`, comments, pagination/filtering (`overdue`, `search`), notifications, activity log, and real MySQL dashboard aggregates: `1/1` passed.
  - Seed & migration verification: `prisma migrate dev --name init` (`flowforge`), `prisma migrate deploy` (`flowforge_test`), and idempotent `npm run prisma:seed` (run twice consecutively) all passed.
- **Phase 3 (2026-12-17):**
  - Frontend (`vitest run` with jsdom + React Testing Library, `src/tests/App.test.tsx`): `1` test file, `5/5` tests passed (unauthenticated redirect + login error alert, dashboard KPIs & status/stage/activity render, instance detail stage transition flow, workflow template editor submission, workspace creation).
  - Frontend static checks & build: `eslint` (0 errors, React 19 `set-state-in-effect` clean), `prettier --check`, `tsc --noEmit`, and `vite build` (`253ms`) all passed.
- **Phase 4 (2026-12-17):**
  - Backend full suite (`npm test` against live Docker `mysql:8.4` `flowforge_test`): `5` files, `10/10` tests passed in `3.29s`; `eslint`, `prettier --check`, `tsc --noEmit`, `build` passed.
  - Frontend full suite (`npm test` after accessibility `buttonClasses` refactor): `1` file, `5/5` tests passed in `1.17s`; `eslint`, `prettier --check`, `tsc --noEmit`, `vite build` (`218ms`) passed.
  - Live browser E2E verification (`http://localhost:5173` against Express `localhost:4000` + seeded MySQL `flowforge`):
    - Verified unauthenticated redirect to `/login`, wrong-password `role="alert"` error banner (`"Invalid email or password"`), demo owner login (`owner@acme.dev`), live MySQL dashboard KPIs (`2` total, `1` pending, `1` completed, `1` overdue), `/workflows`, `/tasks`, `/instances/:id`, `/activity`, `/team`, and `/settings`.
    - Verified responsive mobile (`390x844`) zero horizontal overflow and mobile nav toggle, plus desktop (`1280x800`) layout.
    - Verified `0` console errors, `0` failed network requests, and `0` nested `a button` elements after replacing `<Link><Button>` with `buttonClasses()`.
    - Captured real screenshots (`assets/dashboard.png`, `assets/instance-detail.png`).
- **Phase 12 (2026-12-18):**
  - **Expanded Real-MySQL Integration & Constraints (`tests/integration/constraintsAndTransactions.test.ts`):** verified duplicate template name per org (`409`), non-member assignee rejection (`400`) leaving `0` orphan instances/activity rows, invalid self/backward stage transition (`409`) leaving only `1` `INSTANCE_STAGE_CHANGED` audit row, and last-Owner `DELETE` block (`409 LAST_OWNER`).
  - **Backend Coverage (`npm run test:coverage`):** `7` test files, `14/14` passed (`5.11s`) -> `78.76%` Statements / `61.38%` Branches / `78.44%` Functions / `79.13%` Lines.
  - **Frontend Unit/Component Coverage (`npm run test:coverage`):** `1` test file, `5/5` passed (`1.46s`) -> `36%` Statements / `28.68%` Branches / `31.09%` Functions / `37.7%` Lines.
  - **Playwright E2E + Axe Accessibility (`npm run test:e2e` against live Express + Vite preview + MySQL 8.4):** `2/2` Chromium tests passed (`6.2s`), covering all 10 end-to-end flows with zero mocked core APIs and zero serious/critical `axe-core` violations across `/login`, `/register`, `/dashboard`, `/workspaces`, `/workflows`, `/workflows/new`, `/tasks`, `/instances/:id`, `/activity`, and `/team` (after fixing `<main>` landmarks on auth pages and `text-slate-600` contrast on card labels).
- **Phase 13A (2026-12-18):**
  - **Production Config & RDS TLS (`tests/unit/cloudConfig.test.ts`):** `5/5` tests passed — validates dev `disabled` mode, production `verify_full` with `certs/rds-global-bundle.pem` (`rejectUnauthorized: true`, never `false`), rejection of insecure HTTP/wildcard `CORS_ORIGIN`, placeholder `SESSION_SECRET`, missing/corrupt CA PEM files, and URL `?sslmode=verify_full` inference (`8` backend files, `19/19` tests passed in `4.91s`).
  - **Frontend Relative API Build & E2E:** `VITE_API_BASE_URL=/api/v1 npm run build` produced clean SPA assets (`dist/assets/index-*.js` using `/api/v1`), Vite E2E + Axe passed `2/2` (`7.8s`), Vitest `5/5` passed (`1.67s`).
  - **Docker Runtime, Migrator & Migration Execution Verification:** built `--target runner` (`1.3GB`), `--target migrator` (`1.63GB`), and `frontend` (`VITE_API_BASE_URL=/api/v1`, `76.4MB`); executed `npx prisma migrate deploy` from `flowforge-migrator` against local MySQL `flowforge_test` cleanly and confirmed production seed guard blocks seeding without `ALLOW_DEMO_SEED=true`.
