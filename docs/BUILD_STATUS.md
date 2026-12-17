# Build Status — FlowForge

## Current Phase
- **Current Phase:** Phase 13A — Cloud Deployment Readiness Fixes *(Merged into `main`)*
- **Exact Next Task:** Await explicit user instruction for Phase 13B AWS infrastructure provisioning (zero AWS resources provisioned yet).

## Git Status
- **Current Branch:** `main` (tracking `origin/main` at `https://github.com/AmriteshRanjan05/flowforge_workflow_platform.git`)
- **Last Successful Merge Commit:** `35bf93a` (`Merge pull request #1 from AmriteshRanjan05/feat/phase-13a-cloud-readiness`, PR #1 head `634a36d`).

## Completed Tasks
- [x] Phase 0: Environment audit, workspace docs, and 11 repository docs created.
- [x] Phase 1: Initialized Git repo, Express 5 + Prisma 7 + MySQL 8.4 Docker Compose + React 19 + Vite 8 + Tailwind v4 + CI baseline.
- [x] Phase 2: Complete multi-tenant backend (12-table Prisma schema, migration, seed, Argon2id cookie auth, `OWNER`/`ADMIN`/`MEMBER` RBAC, invitations, workflow templates/instances/transitions, comments, activity, notifications, real MySQL dashboard, OpenAPI/Swagger UI, `10/10` unit & MySQL integration tests).
- [x] Phase 3: Complete React 19 SaaS frontend wired to `/api/v1` + `5/5` frontend tests.
- [x] Phase 4: Re-verified full backend (`10/10`) and frontend (`5/5`) suites, fixed `<Link><Button>` nested interactive accessibility issue via `buttonClasses()`, verified live browser E2E flows across desktop (`1280x800`) and mobile (`390x844`) against Express + Docker MySQL 8.4 with zero console/network errors, captured real screenshots (`assets/dashboard.png`, `assets/instance-detail.png`), added `assets/architecture.svg`, and finalized README + resume evidence.
- [x] Phase 9: Added multi-stage `backend/Dockerfile`, `frontend/Dockerfile`, `frontend/nginx.conf`, and `.dockerignore` files; verified `docker build` for both images; updated CI with `docker` build verification job; wrote comprehensive AWS reference architecture, Kubernetes vs. ECS Fargate evaluation, and `docs/DEMO_SCRIPT.md`.
- [x] Phase 10: Final security, DB design, test verification (`10/10` backend MySQL tests `4.21s`, `5/5` frontend tests `3.16s`), GitHub metadata (`AmriteshRanjan05/flowforge_workflow_platform`), and resume evidence audit completed.
- [x] CI Verification: Fixed `.github/workflows/ci.yml` (`DATABASE_URL` passed to `npx prisma generate`); verified remote GitHub Actions run [`50088564177`](https://github.com/AmriteshRanjan05/flowforge_workflow_platform/actions/runs/50088564177) succeeded across all jobs (`frontend` `31s`, `backend` `1m19s`, `docker` `1m8s`).
- [x] Phase 11: Implemented `TRUST_PROXY=0` safe default (`TRUST_PROXY=1` ALB docs), dual IP + SHA-256-hashed email login throttling, invitation-acceptance rate limiting without test-only bypasses, `Origin`/`Sec-Fetch-Site` CSRF guard + JSON `Content-Type` enforcement (`src/middleware/csrf.ts`), threat model (`docs/SECURITY.md`), and integration security tests (`tests/integration/security.test.ts`).
- [x] Phase 12: Added DB constraint & transactional rollback integration tests (`tests/integration/constraintsAndTransactions.test.ts`), enabled `@vitest/coverage-v8` baselines on backend (`78.76%` statements / `79.13%` lines) and frontend (`36%` statements / `37.7%` lines), built Playwright + `@axe-core/playwright` real-stack E2E suite (`frontend/e2e/flowforge.spec.ts`), fixed `<main>` landmarks on `/login` & `/register` plus `text-slate-600` contrast on muted labels, and wired `e2e` + coverage into `.github/workflows/ci.yml`.
- [x] Phase 13A: Added official Amazon RDS global CA bundle (`backend/certs/rds-global-bundle.pem`, 114 certs), verified MariaDB adapter TLS (`DB_SSL_MODE=verify_full`, `rejectUnauthorized: true`, strict production validation in `src/config/env.ts` & `src/config/prisma.ts`), comma-separated `CORS_ORIGIN` support in `src/app.ts`, dedicated `migrator` Docker build target (`backend/Dockerfile`) + production demo-seed guard (`ALLOW_DEMO_SEED=true` + 12+ char `SEED_DEMO_PASSWORD`), `cloudConfig.test.ts`, relative `/api/v1` frontend bundle verification, and updated CI `docker` job.

## Incomplete Tasks
- None for FlowForge MVP (Phases 1–4 complete; Phase 9 covers cross-project deployment & portfolio polish after Nexus).

## Known Bugs / Blockers
- **Dev-only audit note:** `npm audit` and `npm audit --omit=dev` in `backend/` report 3 high advisories (`GHSA-7589-6fvf-x4pw` / `effect@3.20.0` ReDoS via `@prisma/config@7.10.1` -> `prisma@7.10.1`), confirmed CLI-only (`npm ls effect`) and not invoked at Express runtime; do not force-downgrade to Prisma 6.
- **Engine warning:** `vitest@5.1.2` prints `EBADENGINE` warning on Node `v25.2.1` (tests execute cleanly).
- **Phase 11 Security Status (`docs/SECURITY.md`):**
  - Implemented & verified: `TRUST_PROXY=0` default, IP + hashed-account login throttling, `/invitations/:token/accept` rate limiting, `Origin`/`Sec-Fetch-Site` CSRF + JSON `Content-Type` middleware (`6` test files / `13/13` backend tests passed in `3.91s`).
  - Remaining / Deferred: Single-instance in-memory rate-limit counters (Redis store required for multi-replica scaling); `effect@3.20.0` (`GHSA-7589-6fvf-x4pw`) CLI-only advisory remains unresolved upstream in `@prisma/config@7.10.1`.

## Tests Executed & Actual Results
- Backend (`npm run lint`, `npm run format:check`, `tsc --noEmit`, `npm run build`, `npm test` against live Docker `mysql:8.4` `flowforge_test`): `8` files, `19/19` tests passed (`4.91s`), including `tests/unit/cloudConfig.test.ts` (`5/5`).
- Frontend (`npm run lint`, `format:check`, `typecheck`, `test:coverage`, `build`): `1` file, `5/5` passed (`1.67s`, `36%` Stmts / `37.7%` Lines); `VITE_API_BASE_URL=/api/v1` build verified clean with relative `/api/v1` and zero embedded secrets.
- Playwright E2E + Axe (`npm run test:e2e`): `2/2` Chromium tests passed (`7.8s`) with zero serious/critical accessibility violations.
- Docker builds & migration container verification: `flowforge-backend:phase13a` (`--target runner`, `1.3GB`), `flowforge-migrator:phase13a` (`--target migrator`, `1.63GB`), and `flowforge-frontend:phase13a` (`76.4MB` with `VITE_API_BASE_URL=/api/v1`) all built cleanly; `flowforge-migrator:phase13a` executed `npx prisma migrate deploy` against `host.docker.internal:3306/flowforge_test` cleanly and rejected production `npm run prisma:seed` without `ALLOW_DEMO_SEED=true`.
- Remote GitHub Actions CI ([`50157602147`](https://github.com/AmriteshRanjan05/flowforge_workflow_platform/actions/runs/50157602147) on `main` merge `35bf93a`): **`success`** across `e2e` (`1m53s`, `2 passed`), `backend` (`55s`), `docker` (`2m20s` including real-MySQL `flowforge-migrator` verification), and `frontend` (`24s`); pre-merge PR #1 CI ([`50156147743`](https://github.com/AmriteshRanjan05/flowforge_workflow_platform/actions/runs/50156147743)) also **`success`**.

## Latest Architecture Decisions
- Extracted `buttonClasses()` in `frontend/src/components/ui/Button.tsx` so navigation links styled as buttons render valid `<a>` elements without nested `<button>` tags.
