# Security & Threat Model — FlowForge

## 1. Authentication, Sessions & Rate Limiting
- **Password storage:** Argon2id (`argon2` library) hashes per user; never logged (`pino` redacts `password`, `passwordHash`, `cookie`, `set-cookie`, `authorization`, `token`).
- **Session transport:** Opaque 256-bit random tokens hashed with SHA-256 (`sessions.token_hash`), delivered in `HttpOnly`, `SameSite=Lax`, `Secure` (when `NODE_ENV=production`) cookies.
- **Rate limiting (`backend/src/middleware/rateLimit.ts` + `backend/src/utils/clientIp.ts`):**
  - `POST /api/v1/auth/register`: IP sliding-window limiter (`15` req / 15m default).
  - `POST /api/v1/auth/login`: Dual-layer limiter — IP limiter (`40` req / 15m) + account-aware limiter (`15` req / 15m keyed by `sha256("email:" + normalizedEmail)`, preventing brute-force across rotating IPs without storing raw emails in limiter state or permanently locking accounts).
  - `POST /api/v1/invitations/:token/accept`: IP limiter (`20` req / 15m) defending opaque invite tokens.
  - **Authenticated API abuse limits:** Session routes (`60` req / 15m per user), organization creation (`15` req / 15m per user), per-user+org writes (`60` req / 1m) stacked with per-tenant write ceilings (`200` req / 1m per `organizationId`), standard org reads (`120` req / 1m), and expensive aggregation/audit reads (`/dashboard`, `/activity`: `30` req / 1m per user+org).
  - **Testability without bypass flags:** Limiters remain active across all environments; tests inject tight limits via `createApp({ rateLimits })` rather than relying on a `NODE_ENV === "test"` bypass.
- **Trusted Proxy (`TRUST_PROXY` + `TRUSTED_PROXY_CIDRS`):** Defaults to `0` (`app.set("trust proxy", 0)`), ignoring spoofed `X-Forwarded-For` and RFC 7239 `Forwarded` headers. When `TRUST_PROXY > 0` (e.g. `TRUST_PROXY=2` + `TRUSTED_PROXY_CIDRS=10.20.0.0/16` behind Vercel -> AWS API Gateway HTTP API -> VPC Link), `resolveClientIp()` walks `X-Forwarded-For`—or falls back to RFC 7239 `Forwarded` (`for=...`) when `X-Forwarded-For` is omitted by HTTP API—right-to-left, halting before malformed/obfuscated entries.
- **Production CSP & Timeouts:** Swagger UI (`/api/docs`) is disabled by default when `NODE_ENV === "production"`, preserving full `helmet()` `Content-Security-Policy` headers on every response; `server.ts` configures `requestTimeout = 30s` and `headersTimeout = 10s`.
- **Scaling limitation (Deferred):** Express `express-rate-limit` uses in-memory storage (single-instance). Deploying 2+ ECS Fargate tasks requires attaching a shared Redis store (`rate-limit-redis`).

## 2. CSRF & Content-Type Threat Model
- **Primary controls:** `HttpOnly` + `SameSite=Lax` cookies + single-origin `CORS_ORIGIN` (`credentials: true`).
- **Secondary defense (`backend/src/middleware/csrf.ts`):**
  - All unsafe methods (`POST`, `PATCH`, `PUT`, `DELETE`) verify Fetch Metadata (`Sec-Fetch-Site: cross-site` -> `403 CSRF_FORBIDDEN`) and validate `Origin` (with `Referer` origin fallback) against configured `CORS_ORIGIN`.
  - Requests declaring `Sec-Fetch-Site: same-site` (sibling subdomain) while carrying a session cookie without a permitted `Origin`/`Referer` are rejected (`403 CSRF_FORBIDDEN`).
  - **Missing-Origin behavior:** Requests with absent `Origin`, `Referer`, and non-hostile `Sec-Fetch-Site` remain allowed to support legitimate non-browser API clients (`curl`, Supertest, internal workers).
  - **JSON Content-Type guard:** `requireJsonContentType` requires `Content-Type: application/json` (`415 UNSUPPORTED_MEDIA_TYPE`) on JSON-body mutating endpoints while preserving bodyless action routes (`/auth/logout`, `/invitations/:token/accept`, `/notifications/read-all`, `/notifications/:notificationId/read`).

## 3. Multi-Tenant Authorization & Data Isolation
- Every organization-owned route passes `requireAuth` -> `requireOrgMembership` (compound `(organizationId, userId)` lookup) -> `requireOrgRole(...)` and compound `{ id, organizationId }` repository queries (`tests/integration/tenantIsolation.test.ts`).

## 4. Dependency Advisory Disclosure (Unresolved Upstream Limitation)
- **`npm audit` / `npm audit --omit=dev` (2026-12-17):** Reports 3 high-severity findings in `prisma@7.10.1` -> `@prisma/config@7.10.1` -> `effect@3.20.0` (`GHSA-7589-6fvf-x4pw` / `CWE-1333`: ReDoS in `Schema.TemplateLiteral`).
- **Registry check:** Verified `npm view @prisma/config@latest dependencies` still pins `"effect": "3.20.0"`; `npm audit fix --force` proposes a breaking downgrade to Prisma `6.12.0` (incompatible with `@prisma/adapter-mariadb@7.10.1` and `prisma.config.ts`).
- **Exposure status:** `npm ls effect @prisma/config` traces `effect@3.20.0` exclusively to Prisma CLI/configuration loading (`@prisma/config`), not Express HTTP request handlers or user-input validation schemas. In `backend/Dockerfile` (`runner` stage), `npm ci --omit=dev --omit=peer` was found to break npm dependency resolution for `express`; therefore `runner` uses `npm ci --omit=dev` followed by explicit removal of unused CLI/Prisma `devOptional` directories (`effect`, `prisma`, `@prisma/config`, `@prisma/dev`, `@prisma/engines*`, `@prisma/fetch-engine`, `@prisma/query-plan-executor`, `@prisma/streams-local`, `@prisma/studio-core`) and unused global `npm`/`corepack` binaries—eliminating all `36` HIGH/CRITICAL `trivy image` CVEs from `flowforge-backend` while preserving `migrator` and verified live Prisma MySQL runtime behavior. Track upstream Prisma 7 releases for an `effect > 3.22.0` bump in `migrator` / `package-lock.json`.
