# Resume Evidence — FlowForge

Strict honesty policy: Only move items to **Implemented**, **Tested**, or **Verified Measurable Results** after code exists and tests/commands have actually run.

## 1. Planned Features (Phases 2–4)
- Multi-tenant organization workspaces with `Owner` / `Admin` / `Member` RBAC
- Argon2 + `HttpOnly` session cookie authentication
- Configurable workflow templates, stages, and role-gated stage transitions
- Workflow instances with assignments, due dates, transactional transitions, comments, audit logs, and notifications
- Real MySQL-backed operational dashboard, OpenAPI 3.1 docs

## 2. Implemented Features (Phase 1)
- Independent repository scaffolded with Express 5 + TypeScript + Prisma 7 (`@prisma/adapter-mariadb`) backend and React 19 + TypeScript + Vite 8 + Tailwind CSS v4 frontend
- Docker Compose MySQL 8.4 environment with automated database initialization (`flowforge`, `flowforge_test`)
- Security and observability baseline (`helmet`, `cors`, `x-request-id`, Pino structured logging with secret redaction, centralized error handler)
- `/api/v1/health` endpoint checking real MySQL connectivity (`SELECT 1`) and base frontend status shell
- GitHub Actions CI workflow (`.github/workflows/ci.yml`)

## 3. Tested Features (Phase 1)
- Backend `GET /api/v1/health` verified against live Docker MySQL 8.4 (`tests/health.test.ts`, 2/2 tests passed)
- Frontend base shell health & error rendering verified (`src/tests/App.test.tsx`, 2/2 tests passed)
- Live compiled backend (`node dist/server.js`) and frontend preview (`vite preview`) startup verified

## 4. Verified Measurable Results
- Backend: `vitest run` — 2/2 tests passed in 434ms; `tsc` build and ESLint/Prettier passed.
- Frontend: `vitest run` — 2/2 tests passed in 1.00s; `vite build` succeeded in 210ms; `npm audit` 0 vulnerabilities.

## 5. Safe Resume Claims Today
- **Too early for FlowForge resume bullets yet.** Core multi-tenancy, authentication, workflow state machine, and integration tests are scheduled for Phases 2–4.
