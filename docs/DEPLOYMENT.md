# Deployment & Production Readiness Guide — FlowForge

> **Deployment Status Note:** FlowForge has been verified locally (Node.js + Express + Prisma + Docker MySQL 8.4 + React/Vite) and packaged into multi-stage Docker images. **No paid AWS resources have been provisioned or deployed**; the AWS section below is a production reference architecture ready for deployment after account approval.

---

## 1. Production Configuration Review

| Setting / Component | Development | Production Requirement | Source Reference |
|---|---|---|---|
| `NODE_ENV` | `development` | `production` (sets `Secure` session cookies, enforces HTTPS `CORS_ORIGIN`, non-placeholder `SESSION_SECRET`, and verified TLS) | `backend/src/config/env.ts` |
| `SESSION_SECRET` | Dev placeholder in `.env` (gitignored) | 32+ char non-placeholder random string injected via AWS Secrets Manager / SSM | `backend/src/config/env.ts` |
| `DATABASE_URL` | `127.0.0.1:3306` Docker MySQL | Private RDS MySQL endpoint (`mysql://...`) | `backend/src/config/prisma.ts` |
| `DB_SSL_MODE` / `DB_SSL_CA_PATH` | `disabled` | `DB_SSL_MODE=verify_full` + Amazon RDS Global CA bundle (`/app/certs/rds-global-bundle.pem`), enforcing `rejectUnauthorized: true` (never `false`) | `backend/src/config/prisma.ts`, `backend/certs/rds-global-bundle.pem` |
| `CORS_ORIGIN` | `http://localhost:5173` | Explicit HTTPS origin(s), comma-separated if multiple; wildcards rejected in production | `backend/src/app.ts`, `backend/src/middleware/csrf.ts` |
| Logging | Pino info stdout | JSON structured stdout (`pino`) with password/cookie redaction | `backend/src/config/logger.ts` |
| Proxy & Rate Limit | `TRUST_PROXY=0` (`localhost`) | **`TRUST_PROXY=1`** (ALB -> ECS) or **`TRUST_PROXY=2`** (CloudFront -> ALB -> ECS) | `backend/src/config/env.ts`, `backend/src/middleware/rateLimit.ts` |
| CSRF & Media Type | Same-origin localhost | Same-origin CloudFront (`VITE_API_BASE_URL=/api/v1`) or same-registrable-domain subdomains (`Sec-Fetch-Site` rejects `cross-site`) | `backend/src/middleware/csrf.ts` |
| Security Headers | Helmet defaults | `helmet()` + Nginx SPA headers (`nosniff`, `DENY`, `strict-origin-when-cross-origin`) | `backend/src/app.ts`, `frontend/nginx.conf` |
| Health Check | `GET /api/v1/health` | Runs `SELECT 1` via Prisma; target group check every 30s | `backend/src/app.ts`, `backend/Dockerfile` |
| Graceful Shutdown | `SIGINT` / `SIGTERM` | Closes HTTP server and calls `prisma.$disconnect()` | `backend/src/server.ts` |

### Secret Hygiene Checklist
- `.gitignore` excludes all `.env`, `node_modules/`, and `dist/` outputs.
- `backend/.env.example` and `frontend/.env.example` contain non-sensitive placeholders only.
- Cookies are signed/hashed server-side (`sessions.token_hash`), `HttpOnly`, and `SameSite=Lax`.
- CI runs using ephemeral test secrets scoped exclusively to the GitHub Actions MySQL service container.

---

## 2. Docker Packaging & Evaluation

FlowForge includes hardened multi-stage images:
- [`backend/Dockerfile`](../backend/Dockerfile) defines dedicated **`migrator`** and **`runner`** build targets:
  - `runner` (default): `npm ci --omit=dev`, compiled `dist/` (including Prisma client), `/app/certs/rds-global-bundle.pem`, non-root user `flowforge`, and `/api/v1/health` `HEALTHCHECK`. Excludes `prisma/`, `src/`, `tsx`, and dev tools.
  - `migrator`: packages full `node_modules` (`prisma` CLI + `tsx`), `prisma/`, `prisma.config.ts`, `src/`, and `/app/certs/rds-global-bundle.pem` for pre-release schema deployment.
- [`frontend/Dockerfile`](../frontend/Dockerfile): `node:22-alpine` builds the static Vite bundle with build-time `VITE_API_BASE_URL` (supporting `/api/v1` for CloudFront same-origin routing), served by `nginx:1.27-alpine`.

### Build & Production Migration Procedure
```bash
# 1. Build runtime API image, dedicated migrator image, and relative-API frontend image
docker build --target runner -t flowforge-backend:latest ./backend
docker build --target migrator -t flowforge-migrator:latest ./backend
docker build --build-arg VITE_API_BASE_URL=/api/v1 -t flowforge-frontend:latest ./frontend

# 2. Run schema migrations as a one-off release task before shifting ALB traffic
# Include sslcert & sslaccept=strict on RDS URLs for Prisma's schema engine
docker run --rm \
  -e NODE_ENV=production \
  -e DATABASE_URL="mysql://flowforge:<PASSWORD>@<RDS_HOST>:3306/flowforge?sslcert=/app/certs/rds-global-bundle.pem&sslaccept=strict" \
  flowforge-migrator:latest npx prisma migrate deploy

# 3. Optional controlled seeding (never run automatically in production; requires ALLOW_DEMO_SEED=true + 12+ char SEED_DEMO_PASSWORD)
docker run --rm \
  -e NODE_ENV=production \
  -e ALLOW_DEMO_SEED=true \
  -e SEED_DEMO_PASSWORD="<STRONG_12_CHAR_DEMO_PASSWORD>" \
  -e DB_SSL_MODE=verify_full \
  -e DB_SSL_CA_PATH=/app/certs/rds-global-bundle.pem \
  -e DATABASE_URL="mysql://flowforge:<PASSWORD>@<RDS_HOST>:3306/flowforge" \
  flowforge-migrator:latest npm run prisma:seed
```

**Why Docker adds value:** Reproducible Node 22 / Prisma / Nginx runtime parity between developer laptops, GitHub Actions CI, and cloud container runtimes (AWS ECS Fargate).

---

## 3. AWS Reference Architecture (Unprovisioned Blueprint)

```text
User Browser (HTTPS)
   │
   ├──▶ Amazon CloudFront + S3 (Private Bucket, OAC)
   │       └─ Serves static React/Vite bundle (`frontend/dist`)
   │
   └──▶ Application Load Balancer (HTTPS via ACM)
           └─ Target Group health check: GET /api/v1/health (200 OK)
           ▼
        AWS ECS Fargate (Private Subnets, 2+ Tasks)
           ├─ Image: ECR `flowforge-backend` (Port 4000)
           ├─ Env / Secrets: AWS Secrets Manager (`DATABASE_URL`, `SESSION_SECRET`)
           └─ Logs: CloudWatch Logs (structured Pino JSON)
           ▼
        Amazon RDS for MySQL 8.x (Private Subnets, Multi-AZ)
           ├─ Automated snapshots + encrypted storage (KMS)
           └─ Security Group allows TCP 3306 ONLY from ECS Task SG
```

### Production Migration Workflow
Run `npx prisma migrate deploy` cleanly as a one-off ECS Fargate release task (before shifting ALB traffic to new API tasks) rather than running schema DDL automatically inside every scaling container boot.

---

## 4. Kubernetes Evaluation — Does EKS Add Value Here?

**Assessment: No — Kubernetes (Amazon EKS) is intentionally NOT recommended at FlowForge's current scale.**

| Criterion | FlowForge Reality | ECS Fargate Fit | Kubernetes (EKS) Overhead |
|---|---|---|---|
| Architecture | Single Express modular monolith + static SPA | Ideal (1 backend service + S3/CloudFront) | Overkill for a single backend deployment unit |
| Control Plane Cost | Portfolio / early-stage SaaS cost budget | `$0` control-plane fee | `~$73/month` per cluster before worker nodes |
| Operations | Solo / small engineering team | Native ALB, CloudWatch, IAM task roles, zero node patching | Must maintain Ingress controllers, Cert-Manager, CSI drivers, Helm/manifests |
| Scaling Needs | Horizontal stateless Express replicas (DB-backed sessions) | Auto-scales on CPU/ALB request count in <60s | Only justified if managing 10+ microservices, multi-team namespaces, or custom operators |

**When to revisit Kubernetes:** Revisit EKS only if FlowForge splits into 8–10+ independently deployed services, adopts event-driven worker fleets needing KEDA autoscaling, or requires multi-cloud portability.

---

## 5. CI/CD Pipeline

[`.github/workflows/ci.yml`](../.github/workflows/ci.yml) runs on every push/PR to `main`:
1. **`backend` job:** Provisions MySQL 8.4 service container -> `npm ci` -> `prisma generate` -> `prisma migrate deploy` -> `lint`, `format:check`, `typecheck`, `build` -> real-MySQL `vitest` suite (including cross-tenant isolation tests).
2. **`frontend` job:** `npm ci` -> `lint`, `format:check`, `typecheck`, `test`, `build`.
3. **`docker` job:** Verifies multi-stage `backend/Dockerfile` and `frontend/Dockerfile` build cleanly.
