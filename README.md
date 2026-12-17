# FlowForge — Multi-Tenant Workflow Management Platform

A configurable, cross-industry multi-tenant SaaS workflow management platform built with **React 19**, **TypeScript**, **Tailwind CSS**, **Node.js**, **Express 5**, **Prisma 7**, and **MySQL 8.4**.

Organizations configure reusable workflow templates with ordered stages and role-gated transitions, launch workflow instances, collaborate via comments and notifications, and track real-time operational metrics isolated strictly per tenant.

---

## Architecture

<p align="center">
  <img src="assets/architecture.svg" alt="FlowForge Multi-Tenant Architecture" width="100%" />
</p>

## Live Product Screenshots

<p align="center">
  <img src="assets/dashboard.png" alt="FlowForge Operational Dashboard backed by MySQL" width="100%" />
</p>

<p align="center">
  <img src="assets/instance-detail.png" alt="FlowForge Workflow Instance Stage Transitions and Comments" width="100%" />
</p>

## Core Features

- **Authentication & Session Security:** Argon2id password hashing, `HttpOnly` `SameSite=Lax` cookies backed by SHA-256 hashed DB sessions in MySQL, and rate-limited auth endpoints.
- **Multi-Tenant Isolation & RBAC:** Shared-schema isolation keyed by `organization_id` and compound `(id, organization_id)` constraints, `Owner` / `Admin` / `Member` roles, email invitations with hashed tokens, and last-Owner protection.
- **Workflow Engine & State Machine:** Configurable templates (`WorkflowStage` + `StageTransition` graph validation), `ACTIVE`-only instance creation, and atomic `prisma.$transaction` stage transitions enforcing allowed edges and actor roles.
- **Collaboration & Auditability:** Comments, immutable `ActivityEvent` audit history, in-app notifications with unread tracking, search/filtering/pagination, and real MySQL dashboard KPIs.
- **API Documentation:** OpenAPI 3.1 specification at `/api/docs.json` and interactive Swagger UI at `/api/docs`.

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, TypeScript, Vite 8, Tailwind CSS v4, React Router 7, Lucide Icons |
| Backend | Node.js, TypeScript, Express 5, Zod, Argon2, Helmet, CORS, Pino, Swagger UI |
| Database | MySQL 8.4 (InnoDB), Prisma 7 (`@prisma/adapter-mariadb`) |
| Testing & CI | Vitest, Supertest, React Testing Library, ESLint, Prettier, GitHub Actions |

## Prerequisites

- Node.js 22+ (verified on Node `v25.2.1`, npm `11.6.2`)
- Docker Desktop (for MySQL 8.4)

## Local Setup

### 1. Start MySQL 8.4

```bash
docker compose up -d --wait
```

This initializes `flowforge` and `flowforge_test` databases on `localhost:3306`.

### 2. Run the Backend

```bash
cd backend
cp .env.example .env
npm install
npx prisma generate
npx prisma migrate dev
npm run prisma:seed
npm run dev
```

Backend URLs:
- Health check: `http://localhost:4000/api/v1/health`
- Swagger UI: `http://localhost:4000/api/docs`
- OpenAPI JSON: `http://localhost:4000/api/docs.json`

Seeded local development accounts (password: `ChangeMe-123!`):
- `owner@acme.dev` (`OWNER` of Acme Operations)
- `admin@acme.dev` (`ADMIN` of Acme Operations)
- `member@acme.dev` (`MEMBER` of Acme Operations)
- `dean@northstar.edu` (`OWNER` of Northstar University — separate isolated tenant)

### 3. Run the Frontend

Open a second terminal:

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Frontend runs at `http://localhost:5173`.

## Verification & Tests

### Backend (against live MySQL `flowforge_test`)
```bash
cd backend
npm run lint
npm run format:check
npm run typecheck
npm run build
npm run test:coverage
```

### Frontend & Playwright E2E + Axe Accessibility
```bash
cd frontend
npm run lint
npm run format:check
npm run typecheck
npm run test:coverage
npm run build

# Real Chromium E2E + @axe-core/playwright against Express (:4000), Vite preview (:5173), and MySQL (:3306)
npx playwright install chromium   # once locally
npm run test:e2e
```
Note: `test:e2e` expects the backend build (`npm --prefix ../backend run build`), seeded MySQL (`flowforge`), and frontend build (`npm run build`) to be up to date; GitHub Actions runs all `backend`, `frontend`, `e2e`, and `docker` jobs automatically on every push to `main`.

## Current Scope & Limitations

- Local Docker Compose environment is configured and verified; production cloud hosting (AWS ECS/RDS/CloudFront) is documented as a reference architecture in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) and is not provisioned.
- `vitest@5.1.2` prints an `EBADENGINE` notice on Node `v25.2.1` (all tests execute and pass).
- Dev-only `prisma` CLI pulls transitive `effect <=3.22.0` (`npm audit` high advisory in CLI config, not in runtime production dependencies).

## Documentation

- [Project Brief](docs/PROJECT_BRIEF.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Architectural Decisions](docs/DECISIONS.md)
- [Database Schema](docs/DATABASE_SCHEMA.md)
- [API Specification](docs/API_SPECIFICATION.md)
- [Test Plan](docs/TEST_PLAN.md)
- [Build Status](docs/BUILD_STATUS.md)
- [Learning Notes](docs/LEARNING_NOTES.md)
- [Resume Evidence](docs/RESUME_EVIDENCE.md)
- [Deployment Guide](docs/DEPLOYMENT.md)
- [Security & Threat Model](docs/SECURITY.md)
- [Interview Demo Script](docs/DEMO_SCRIPT.md)
