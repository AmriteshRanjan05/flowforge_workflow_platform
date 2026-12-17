# Interview Demonstration Script — FlowForge

Use this 3-minute walkthrough during technical interviews to demonstrate both working software and underlying backend engineering decisions.

## 0. Pre-Demo Startup (~30 seconds)
```bash
cd flowforge-workflow-platform
docker compose up -d --wait
cd backend && npx prisma migrate deploy && npm run prisma:seed && npm run dev
# New terminal:
cd frontend && npm run dev
```

## 1. Multi-Tenant Workspace & Role Enforcement (45s)
1. Open `http://localhost:5173`, click the seeded **Acme Operations** owner quick-fill (`owner@acme.dev` / `ChangeMe-123!`), and sign in.
2. Point out the seeded tenant boundary (**Acme Operations** vs **Northstar University**, whose owner account is `dean@northstar.edu`) — requests scope strictly to the selected organization header (`x-organization-id`).
3. Highlight [`backend/tests/integration.test.ts`](../backend/tests/integration.test.ts): automated Vitest + Supertest checks against real MySQL confirm that an authenticated Acme user is denied access when forging a Northstar University workflow or organization ID.

## 2. State-Machine Workflow Engine & Audit Trail (60s)
1. Open **Workflows**, inspect **Employee Onboarding** stages and allowed transitions.
2. Open **Tasks / Instances**, click a workflow instance, and transition it along a configured valid edge — showing the persisted **Comment**, **Activity Event**, and **Notification** updated inside `prisma.$transaction`.
3. Mention that invalid transitions (skipping non-permitted edges or violating `OWNER`/`ADMIN`/`MEMBER` RBAC) are rejected server-side.

## 3. Automated Proof Command (30s)
```bash
cd backend && npm test
```
Demonstrates real-MySQL `10/10` pass covering auth, tenant isolation, state machine rejection, and pagination.
