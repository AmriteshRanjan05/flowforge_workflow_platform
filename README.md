# FlowForge — Multi-Tenant Workflow Management Platform

FlowForge is a configurable, multi-tenant SaaS workflow management platform built with React, TypeScript, Vite, Tailwind CSS, Node.js, Express, Prisma ORM, and MySQL 8.

> **Current Build Status:** Phase 2 Complete (Full Multi-Tenant Backend, MySQL Migrations, Seed Data, OpenAPI Docs, and Integration Tests). Frontend SaaS screens are scheduled for Phase 3. See [docs/BUILD_STATUS.md](docs/BUILD_STATUS.md) and [docs/PROJECT_BRIEF.md](docs/PROJECT_BRIEF.md).

## Architecture Overview

- **Frontend (`frontend/`):** React 19, TypeScript, Vite, Tailwind CSS v4, React Router.
- **Backend (`backend/`):** Node.js, Express 5, TypeScript, Prisma 7 (`@prisma/adapter-mariadb`), Zod, Helmet, CORS, Pino structured logging.
- **Database:** MySQL 8.4 (InnoDB) provisioned locally via Docker Compose.
- **CI:** GitHub Actions workflow in `.github/workflows/ci.yml` running lint, formatting checks, typechecking, build, and tests against a MySQL 8.4 service container.

## Prerequisites

- Node.js 22+ (tested locally on Node `v25.2.1`, npm `11.6.2`)
- Docker Desktop (for MySQL 8.4)

## Local Setup

### 1. Start MySQL 8.4

From `flowforge-workflow-platform/`:

```bash
docker compose up -d --wait
```

This creates the `flowforge` and `flowforge_test` databases on `localhost:3306`.

### 2. Configure and Run the Backend

```bash
cd backend
cp .env.example .env
npm install
npx prisma generate
npx prisma migrate dev
npm run prisma:seed
npm run dev
```

The backend API listens on `http://localhost:4000`:
- Health check: `GET http://localhost:4000/api/v1/health`
- Swagger UI: `http://localhost:4000/api/docs`
- OpenAPI JSON: `http://localhost:4000/api/docs.json`

Demo accounts created by `npm run prisma:seed` (local development only, password `ChangeMe-123!`):
- `owner@acme.dev` (`OWNER` of Acme Operations)
- `admin@acme.dev` (`ADMIN` of Acme Operations)
- `member@acme.dev` (`MEMBER` of Acme Operations)
- `dean@northstar.edu` (`OWNER` of Northstar University — isolated second tenant)

### 3. Configure and Run the Frontend

Open a second terminal:

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

The frontend runs on `http://localhost:5173`.

## Verification Commands

### Backend
```bash
cd backend
npm run lint
npm run format:check
npm run typecheck
npm run build
npm test
```

### Frontend
```bash
cd frontend
npm run lint
npm run format:check
npm run typecheck
npm test
npm run build
```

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
