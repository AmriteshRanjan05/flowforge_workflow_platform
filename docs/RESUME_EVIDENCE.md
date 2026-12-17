# Resume Evidence — FlowForge

Strict honesty policy: Only move items to **Implemented**, **Tested**, or **Verified Measurable Results** after code exists and tests/commands have actually run.

## 1. Planned Features (Phase 4)
- Live browser E2E inspection against running Express + MySQL, responsive & accessibility verification, and real UI screenshots
- Architecture diagram SVG/visual and final portfolio README polish

## 2. Implemented Features (Phases 1–3)
- Modular-monolith Node.js + TypeScript + Express 5 REST API with Prisma 7 (`@prisma/adapter-mariadb`) and 12-table MySQL 8.4 InnoDB schema + SQL migrations + idempotent seed script
- Cookie-based authentication (`HttpOnly`, `SameSite=Lax`, SHA-256 hashed DB sessions in MySQL, Argon2id password hashing, rate limiting on `/api/v1/auth/*`)
- Multi-tenant organization management, email invitations with hashed tokens, and `OWNER` / `ADMIN` / `MEMBER` RBAC with last-Owner protection
- Configurable workflow templates (`WorkflowStage` + `StageTransition` directed graph) and transactional `WorkflowInstance` state transitions (`prisma.$transaction`) with role enforcement, comments, immutable `ActivityEvent` audit logs, in-app notifications, pagination/filtering, and live MySQL dashboard aggregates
- OpenAPI 3.1 specification (`/api/docs.json`) and Swagger UI (`/api/docs`)
- Complete React 19 + TypeScript + Vite + Tailwind CSS SaaS frontend (Login, Register, Workspaces, Operational Dashboard, Workflow Templates & Builder, Task Assignments, Instance Detail with stage transitions & comments, Activity History, Team Management, Settings/Notifications)

## 3. Tested Features (Phases 1–3)
- Backend Vitest + Supertest suite against real Docker MySQL 8.4 (`5` files, `10/10` tests passed, including explicit cross-tenant 403/404 IDOR isolation and transactional state machine tests)
- Frontend Vitest + React Testing Library suite (`1` file, `5/5` tests passed covering auth redirect/error handling, dashboard rendering, stage transitions, workflow editor, and workspace creation)

## 4. Verified Measurable Results
- Backend: `5` test files / `10/10` tests passed in `3.05s`; `eslint`, `prettier`, `tsc`, and `build` passed.
- Frontend: `1` test file / `5/5` tests passed in `1.19s`; `eslint`, `prettier`, `tsc`, and `vite build` (`253ms`) passed.

## 5. Safe Resume Claims Today
- Final resume bullets will be verified in Phase 4 / Phase 10 after live browser verification and screenshot capture.
