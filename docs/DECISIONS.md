# Architectural Decisions — FlowForge

## ADR-001: Modular Monolith with Layered Modules
- **Context:** Need clean domain boundaries without distributed microservice overhead for a single-deployable SaaS backend.
- **Decision:** Structure Express backend as a modular monolith (`auth`, `organizations`, `memberships`, `workflows`, `instances`, `comments`, `activity`, `notifications`, `dashboard`), separating routes, schemas, controllers, services, and repositories.
- **Trade-offs:** Easier refactoring, ACID transactions across domains (e.g., updating instance + writing audit event), and simpler local/CI setup; scaling individual modules independently later would require extracting interfaces.

## ADR-002: Shared-Database Row-Level Multi-Tenancy (`organization_id`)
- **Context:** Multiple organizations share one platform. Alternatives are database-per-tenant, schema-per-tenant, or shared schema with `organization_id`.
- **Decision:** Shared MySQL schema with mandatory `organization_id` foreign key on every tenant-owned table, enforced by `requireOrgMembership` middleware and compound `{ id, organizationId }` repository queries.
- **Trade-offs:** Simple migrations, low operational cost, and straightforward connection pooling; requires strict code discipline and automated cross-tenant isolation tests to prevent IDOR bugs.

## ADR-003: Opaque Database-Backed Sessions in `HttpOnly` Cookies
- **Context:** Token-in-`localStorage` is vulnerable to XSS; stateless JWTs cannot be revoked immediately when a user logs out or loses org membership.
- **Decision:** Issue cryptographically random session tokens stored as SHA-256 hashes in MySQL `sessions`, sent in `HttpOnly`, `SameSite=Lax`, `Secure` (in production) cookies, paired with Origin/custom-header checks for CSRF defense.
- **Trade-offs:** One indexed DB lookup per authenticated request (trivial for portfolio scale) in exchange for instant revocation and strong XSS/CSRF posture.

## ADR-004: Directed Stage-Transition Graph Instead of Arbitrary Scripting Engine
- **Context:** Workflows need configurable stages and transition rules without building a complex visual programming language.
- **Decision:** Model templates as `WorkflowStage` nodes + `StageTransition` directed edges (`fromStageId -> toStageId`, `allowedRoles`), validated inside `prisma.$transaction`.
- **Trade-offs:** Easy to understand, test, and explain in interviews; does not support parallel split/join sub-branches in MVP.

## ADR-005: Prisma 7 (`@prisma/adapter-mariadb`) with MySQL 8.4
- **Context:** Target stack specifies Node.js + TypeScript + Express + MySQL + Prisma ORM. Latest stable Prisma (`7.10.1`) moves connection configuration to `prisma.config.ts` and uses driver adapters (`@prisma/adapter-mariadb`) with ESM (`"type": "module"`).
- **Decision:** Use Prisma `7.10.1` + `@prisma/adapter-mariadb` + `mariadb` driver, constructing `PrismaMariaDb` from parsed `DATABASE_URL` with `allowPublicKeyRetrieval` enabled by default unless `allowPublicKeyRetrieval=false` is explicitly set in the URL (required by MySQL 8.4 `caching_sha2_password` over non-TLS local TCP).
- **Trade-offs:** Aligns with current official Prisma 7 architecture and avoids deprecated binary engines; dev CLI `prisma` pulls transitive `effect <=3.22.0` (`npm audit` high advisory in CLI config only, not in runtime dependencies).

## ADR-006: GitHub Repository Naming Alignment
- **Context:** Master prompt proposed `flowforge-workflow-platform`, while GitHub (`AmriteshRanjan05`) already had `flowforge_workflow_platform`. User confirmed continuing with existing repositories.
- **Decision:** Keep local directory as `flowforge-workflow-platform/` and push to `https://github.com/AmriteshRanjan05/flowforge_workflow_platform.git`.

## ADR-007: Configurable Single-Hop `TRUST_PROXY`, Hashed Login Limits, and Origin/Fetch-Metadata CSRF
- **Context:** Rate limiting based solely on `req.ip` fails behind an ALB if `trust proxy` is `0`, yet blindly enabling `trust proxy` enables `X-Forwarded-For` spoofing; additionally, `SameSite=Lax` alone does not protect sibling subdomains or bodyless POST endpoints.
- **Decision:** Keep `TRUST_PROXY=0` by default (`1` behind single AWS ALB), apply both IP-based and SHA-256-hashed email login throttling plus invitation-acceptance limits without `NODE_ENV === "test"` bypasses, and validate `Origin`/`Sec-Fetch-Site` + `Content-Type: application/json` on unsafe JSON routes (`src/middleware/csrf.ts`).
- **Trade-offs:** In-memory `express-rate-limit` counters protect a single instance (Redis store needed for multi-replica clusters); non-browser clients omitting `Origin` remain supported while cross-site/same-site sibling-subdomain browser requests without allowed `Origin` are blocked (`403`).

## ADR-008: Full-Stack Playwright E2E, Axe Accessibility Gates & Honest V8 Coverage Baselines
- **Context:** Component tests with mocked `fetch` miss routing, real cookie transmission, `sessionStorage` active-org state (`flowforge_active_org_id`), SQL persistence, and visual WCAG issues (`landmark-one-main`, `color-contrast`).
- **Decision:** Add Playwright + `@axe-core/playwright` E2E tests running sequentially against built Vite preview (`localhost:5173`), compiled Express API (`localhost:4000`), and real MySQL 8.4 (`flowforge`), alongside `@vitest/coverage-v8` baselines in both local runs and `.github/workflows/ci.yml`.
- **Trade-offs:** Frontend component coverage (`36%` statements) deliberately focuses on core state/routing logic while interactive multi-screen behavior and accessibility compliance are verified directly against real MySQL in Playwright rather than writing brittle fake UI mocks.

## ADR-009: Amazon RDS CA Verification (`verify_full`), Strict Production Env Validation & Dedicated `migrator` Docker Target
- **Context:** Cloud readiness audit showed `@prisma/adapter-mariadb` does not automatically parse `?ssl=true` into Node `tls.SecureContextOptions`, the `runner` Docker target omitted `prisma/` and `tsx`, and `prisma/seed.ts` defaulted to demo credentials unless guarded.
- **Decision:** Bundle official `certs/rds-global-bundle.pem` (`114` AWS root CAs), enforce `DB_SSL_MODE=verify_full` (`ssl: { ca, rejectUnauthorized: true }`), `https://` `CORS_ORIGIN`, and non-placeholder `SESSION_SECRET` when `NODE_ENV=production` (`parseEnv` + `buildMariaDbPoolConfig`), add a dedicated `migrator` Dockerfile stage for `prisma migrate deploy` and controlled `ALLOW_DEMO_SEED=true` seeding, and keep default `runner` image minimal (`--omit=dev`, no `prisma/` or `src/`).
- **Trade-offs:** Running live TLS handshakes against an actual RDS MySQL endpoint cannot be verified until AWS RDS is provisioned; unit tests verify CA loading, PEM validation, and production config rejection locally without `rejectUnauthorized: false`.

## ADR-012 — Phase 13B-2: RFC 7239 Forwarded IP Parsing, Authenticated Abuse Limits & Prod CSP Hardening
- **Context:** Behind Vercel + AWS API Gateway HTTP API (`VPC Link`), HTTP API translates `X-Forwarded-*` into RFC 7239 `Forwarded` headers, leaving Express's default `req.ip` (`X-Forwarded-For`-only) falling back to VPC Link ENI IPs; meanwhile authenticated org/workflow/dashboard routes lacked rate limits, Swagger UI removed CSP globally, and Node's default 300s `requestTimeout` exceeded Vercel's 120s rewrite timeout.
- **Decision:** Added right-to-left RFC 7239 `Forwarded` + `X-Forwarded-For` IP extraction (`src/utils/clientIp.ts`) gated by `TRUST_PROXY` and optional `TRUSTED_PROXY_CIDRS`; added per-user and per-tenant rate limits across all authenticated routes (`src/middleware/rateLimit.ts`); disabled Swagger UI `/api/docs` when `NODE_ENV === "production"` so Helmet CSP stays intact on every endpoint; mapped body-size errors to `413 PAYLOAD_TOO_LARGE`; and set `requestTimeout = 30s`, `headersTimeout = 10s`.
- **Trade-offs:** In-memory rate limits remain single-instance only (`desired_count <= 1` on ECS until a Redis store is introduced).
