# Deployment & Production Readiness Guide — FlowForge

> **Deployment Status Note:** FlowForge has been verified locally (Node.js + Express + Prisma + Docker MySQL 8.4 + React/Vite) and packaged into multi-stage Docker images. **No paid AWS resources have been provisioned or deployed**; the AWS section below is a production reference architecture ready for deployment after account approval.

---

## 1. Production Configuration Review

| Setting / Component | Development | Production Requirement | Source Reference |
|---|---|---|---|
| `NODE_ENV` | `development` | `production` (sets `Secure` session cookies behind TLS) | `backend/src/config/env.ts` |
| `SESSION_SECRET` | Dev placeholder in `.env` (gitignored) | 32+ byte random string injected via AWS Secrets Manager / SSM | `backend/src/config/env.ts` |
| `DATABASE_URL` | `127.0.0.1:3306` Docker MySQL | Private RDS MySQL endpoint with SSL (`?ssl=true`) | `backend/src/config/prisma.ts` |
| `CORS_ORIGIN` | `http://localhost:5173` | Exact CloudFront/custom HTTPS origin (comma-separated if needed) | `backend/src/app.ts` |
| Logging | Pino pretty/info | JSON structured stdout (`pino`) with password/cookie redaction | `backend/src/config/logger.ts` |
| Proxy & Rate Limit | `TRUST_PROXY=0` (`localhost`) | **`TRUST_PROXY=1`** behind single AWS ALB so `req.ip` reads client IP rather than ALB IP | `backend/src/config/env.ts`, `backend/src/middleware/rateLimit.ts` |
| CSRF & Media Type | Same-origin localhost | Set `CORS_ORIGIN` to exact HTTPS app origin; `Origin`/`Sec-Fetch-Site` checked automatically | `backend/src/middleware/csrf.ts` |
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
- [`backend/Dockerfile`](../backend/Dockerfile): `node:22-alpine` builder runs `prisma generate` + TypeScript build; runtime stage installs `--omit=dev`, switches to non-root user `flowforge`, and configures `HEALTHCHECK` against `/api/v1/health`.
- [`frontend/Dockerfile`](../frontend/Dockerfile): `node:22-alpine` builds the static Vite bundle with build-time `VITE_API_BASE_URL`, served by `nginx:1.27-alpine` with immutable `/assets/` caching and SPA fallback (`try_files $uri $uri/ /index.html`).

### Build & Run Locally
```bash
docker build -t flowforge-backend:latest ./backend
docker build --build-arg VITE_API_BASE_URL=http://localhost:4000/api/v1 -t flowforge-frontend:latest ./frontend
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
