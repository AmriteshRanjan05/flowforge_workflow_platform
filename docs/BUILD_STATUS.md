# Build Status — FlowForge

## Current Phase
- **Current Phase:** Phase 13B-2 — Pre-Deployment Security Remediation *(On feature branch `feat/phase-13b2-security-remediation`; awaiting read-only review before merge)*
- **Exact Next Task:** Read-only review of `feat/phase-13b2-security-remediation`, approve merge/CI verification, and proceed with Phase 13B-2 AWS account preflight (zero AWS resources provisioned yet).

## Git Status
- **Current Branch:** `feat/phase-13b2-security-remediation` (branched from `main` `cc61a65`; `main` untouched)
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
- [x] Phase 13B-2 Security Remediation (`feat/phase-13b2-security-remediation`): Implemented bounded RFC 7239 `Forwarded` + `X-Forwarded-For` right-to-left IP resolution (`src/utils/clientIp.ts`, `TRUSTED_PROXY_CIDRS` in `src/config/env.ts`), tightened auth/register IP limits (`15/15m` register, `40/15m` login), added per-user and per-tenant authenticated write/read/expensive-query rate limiters across all modules (`src/middleware/rateLimit.ts`), disabled `/api/docs` Swagger UI CSP bypass in `NODE_ENV=production` (`src/app.ts`), added `413 PAYLOAD_TOO_LARGE` error mapping & bounded 404 paths (`src/middleware/errorHandler.ts`), and configured `30s` HTTP `requestTimeout` / `10s` `headersTimeout` (`src/server.ts`).
- [x] Phase 13B-2B Container Hygiene (`feat/phase-13b2-security-remediation` — Finding `F-03`): Evaluated `npm ci --omit=dev --omit=peer` (observed npm v10 bug omitting `express` while still keeping `devOptional` `effect@3.20.0`), reverted to `npm ci --omit=dev` with explicit removal of unused Prisma CLI `devOptional` packages (`effect`, `@prisma/config`, `@prisma/dev`, `@prisma/engines*`, `@prisma/fetch-engine`, `@prisma/query-plan-executor`, `@prisma/streams-local`, `@prisma/studio-core`) and unused global `/usr/local/lib/node_modules/npm`, `corepack`, `/usr/local/bin/{npm,npx,corepack}` in `backend/Dockerfile` (`runner` stage, preserving `migrator`). Verified `flowforge-backend:phase13b2b` (`845MB`) has `0` HIGH/CRITICAL Trivy image CVEs and executes live Argon2 + Prisma + MariaDB MySQL queries cleanly.

## Incomplete Tasks
- None for FlowForge MVP (Phases 1–4 complete; Phase 9 covers cross-project deployment & portfolio polish after Nexus).

## Known Bugs / Blockers
- **Dependency & Image Scan Notes (Phase 13B-2B Trivy + `npm audit`):**
  - `npm audit` / `npm audit --omit=dev` & `trivy fs` on repo `package-lock.json` still report `effect@3.20.0` (`GHSA-7589-6fvf-x4pw` / `CVE-2026-121707` High ReDoS in `Schema.TemplateLiteral`) via `@prisma/config@7.10.1` -> `prisma@7.10.1` (CLI/migrator `devOptional` dependency; unresolved upstream in Prisma 7).
  - **`trivy image --severity HIGH,CRITICAL flowforge-backend:phase13b2b`:** **`0` vulnerabilities** (`0` HIGH, `0` CRITICAL across Alpine `3.25.1` and all runtime `app/node_modules/*` packages after removing unused `devOptional` CLI dirs and global `npm`/`corepack`; reduced from `36` pre-remediation findings and `1.3GB` -> `845MB`).
  - `trivy fs` flagged `DS-0002` (HIGH: root `USER` in `frontend/Dockerfile` `nginx:1.27-alpine`, used only in local Compose; production frontend uses Vercel).
- **Engine warning:** `vitest@5.1.2` prints `EBADENGINE` warning on Node `v25.2.1` (tests execute cleanly).
- **Phase 13B-2 / 13B-2B Security Status (`docs/SECURITY.md`):**
  - Implemented & verified: IP + hashed-account login throttling, authenticated per-user & per-org endpoint rate limits, bounded RFC 7239 `Forwarded` / `X-Forwarded-For` IP extraction (`TRUSTED_PROXY_CIDRS`), production Swagger CSP gating, `30s` HTTP request timeout, `413 PAYLOAD_TOO_LARGE` error handler, `Origin`/`Sec-Fetch-Site` CSRF (`9` backend files, `27/27` tests), and clean `runner` container (`0` Trivy HIGH/CRITICAL image CVEs, verified against real Docker MySQL).
  - Remaining / Deferred: Single-instance in-memory rate-limit counters (keep ECS `desired_count <= 1` until shared Redis store); `effect@3.20.0` (`CVE-2026-121707`) upstream advisory in `migrator` / `package-lock.json`.

## Tests Executed & Actual Results
- Backend (`npm run format:check`, `tsc --noEmit`, `eslint .`, `npm run build`, `npm test` against live Docker `mysql:8.4` `flowforge_test`): **`9` files, `27/27` tests passed (`6.00s`)**, including `tests/unit/securityControls.test.ts` (`6/6`), `tests/unit/cloudConfig.test.ts` (`5/5`), `tests/integration/security.test.ts` (`5/5`), and `tests/integration/tenantIsolation.test.ts` (`1/1`).
- Frontend (`tsc --noEmit`, `eslint .`, `vitest run`, `vite build`): **`1` file, `5/5` passed (`1.32s`)**.
- Playwright E2E + Axe (`npm run test:e2e`): **`2/2` Chromium tests passed (`7.9s`)** against live Express + Vite preview + MySQL 8.4.
- Container & Trivy verification (`trivy 0.77.0`): `flowforge-migrator:phase13b2b` (`1.63GB`) verified `npx prisma migrate deploy` against MySQL; `flowforge-backend:phase13b2b` (`845MB`) verified non-root `uid=100(flowforge)`, zero `npm`/`npx`/`corepack`/`effect`/`@prisma/config` dirs, live MySQL `health`/`register`/`orgs` Prisma runtime queries, and **`0` HIGH/CRITICAL `trivy image` CVEs**.

## Latest Architecture Decisions
- Extracted `buttonClasses()` in `frontend/src/components/ui/Button.tsx` so navigation links styled as buttons render valid `<a>` elements without nested `<button>` tags.
