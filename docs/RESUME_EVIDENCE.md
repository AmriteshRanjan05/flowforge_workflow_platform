# Resume Evidence — FlowForge

Strict honesty policy: Only move items to **Implemented**, **Tested**, or **Verified Measurable Results** after code exists and tests/commands have actually run.

## 1. Planned Features (Phases 3–4)
- Full React SaaS frontend screens wired to all backend endpoints (Login/Register, Workspace Switcher, Dashboard, Workflow Templates & Editor, Task Assignments, Instance Details, Activity, Team Management, Settings)
- Live browser UI verification, responsive/accessibility checks, and product screenshots

## 2. Implemented Features (Phases 1–2)
- Modular-monolith Node.js + TypeScript + Express 5 REST API with Prisma 7 (`@prisma/adapter-mariadb`) and 12-table MySQL 8.4 InnoDB schema + SQL migrations + idempotent seed script
- Cookie-based authentication (`HttpOnly`, `SameSite=Lax`, SHA-256 hashed DB sessions in MySQL, Argon2id password hashing, rate limiting on `/api/v1/auth/*`)
- Multi-tenant organization management, email invitations with hashed tokens, and `OWNER` / `ADMIN` / `MEMBER` RBAC with last-Owner protection
- Configurable workflow templates (`WorkflowStage` + `StageTransition` directed graph) and transactional `WorkflowInstance` state transitions (`prisma.$transaction`) with role enforcement, comments, immutable `ActivityEvent` audit logs, in-app notifications, pagination/filtering, and live MySQL dashboard aggregates
- OpenAPI 3.1 specification (`/api/docs.json`) and Swagger UI (`/api/docs`)

## 3. Tested Features (Phases 1–2)
- Auth lifecycle (register, duplicate email rejection, login, logout invalidating cookie, `/auth/me`) against real MySQL 8.4
- RBAC boundaries (`Owner`, `Admin`, `Member`) and invitation acceptance/mismatch checks
- Cross-tenant isolation security (direct cross-org access blocked with `403` and mixed-ID IDOR attacks blocked with `404`)
- Workflow template validation, state-machine transition enforcement, comments, pagination, search/overdue filtering, notifications, and live MySQL dashboard aggregates

## 4. Verified Measurable Results (Phase 2)
- Backend Vitest suite against live Docker MySQL 8.4 (`flowforge_test`): `5` test files, `10/10` tests passed; `eslint`, `prettier --check`, `tsc --noEmit`, and production `build` all passed.
- Frontend Vitest suite (Phase 1 shell): `1` test file, `2/2` tests passed.

## 5. Safe Resume Claims Today
- Wait until Phases 3–4 (complete React UI + browser E2E verification) before publishing final FlowForge resume bullets; backend multi-tenancy, Argon2 cookie auth, transactional workflow state machine, and MySQL integration tests are now implemented and verified.
