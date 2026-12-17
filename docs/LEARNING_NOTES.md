# Learning Notes & Interview Guide — FlowForge

This document captures engineering concepts learned while building FlowForge (especially Node.js, TypeScript backend architecture, and MySQL/Prisma), trade-offs, and interview questions.

## Core Topics Planned for Deep Study During Phases 1–4
1. **Node.js & Event Loop:** Single-threaded event loop, non-blocking I/O, why Express handlers must avoid CPU-heavy synchronous work (and why Argon2 runs on libuv worker threads).
2. **Multi-Tenancy Models:** Shared DB + `organization_id` vs schema-per-tenant vs DB-per-tenant; noisy-neighbor, migration cost, and IDOR prevention with compound `{ id, organizationId }` predicates.
3. **Authentication vs Authorization:** Session cookie verification (`requireAuth`) vs tenant membership & RBAC (`requireOrgRole`); why `HttpOnly` + `SameSite=Lax` beats `localStorage` JWTs against XSS.
4. **Database Normalization & Prisma Migrations:** Why `workflow_stages` and `stage_transitions` are normalized tables rather than an untyped JSON blob; foreign-key integrity vs query speed.
5. **Transactional State Machines:** Using `prisma.$transaction` so stage update + `ActivityEvent` + `Notification` either all commit or all roll back.
6. **REST API Design & Pagination:** Offset vs cursor pagination trade-offs, consistent error envelopes, Zod boundary validation.

*(Detailed concept explanations, failure scenarios, and Q&A will be populated as each feature is implemented and verified in Phases 1–4.)*
