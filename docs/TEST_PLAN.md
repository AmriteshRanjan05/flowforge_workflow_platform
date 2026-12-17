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
  - Backend (`vitest run` against Docker `mysql:8.4`): `1` test file (`tests/health.test.ts`), `2/2` tests passed (`GET /api/v1/health` 200 with `database: "up"`, structured `404` JSON).
  - Backend static checks: `eslint`, `prettier --check`, `tsc --noEmit`, `tsc -p tsconfig.build.json` passed; `npm audit` reported 0 runtime vulnerabilities (`effect <=3.22.0` high advisory in dev-only `prisma` CLI transitive dependency).
  - Frontend (`vitest run` with jsdom + Testing Library): `1` test file (`src/tests/App.test.tsx`), `2/2` tests passed (healthy status render + error alert render).
  - Frontend static checks & audit: `eslint`, `prettier --check`, `tsc --noEmit`, `vite build` passed; `npm audit` reported `0 vulnerabilities`.
  - Live startup verification: `node dist/server.js` returned `200` on `GET /api/v1/health`; `vite preview` returned `HTTP/1.1 200 OK`.
