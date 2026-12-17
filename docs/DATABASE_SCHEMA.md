# Database Schema Design — FlowForge (MySQL 8 / Prisma)

All tables use InnoDB, UTF-8 (`utf8mb4`), UTC timestamps (`DATETIME(3)`), foreign keys, and explicit indexes for tenant-scoped queries.

## Core Entities

1. **`users`**
   - `id` (UUID/CUID PK), `email` (unique), `name`, `password_hash` (Argon2id), `created_at`, `updated_at`
2. **`sessions`**
   - `id` (PK), `user_id` (FK -> `users.id` ON DELETE CASCADE), `token_hash` (unique SHA-256), `expires_at`, `created_at`
   - Index: `(user_id)`, `(expires_at)`
3. **`organizations`**
   - `id` (PK), `name`, `slug` (unique), `created_by_id` (FK -> `users.id`), `created_at`, `updated_at`
4. **`memberships`**
   - `id` (PK), `organization_id` (FK -> `organizations.id` ON DELETE CASCADE), `user_id` (FK -> `users.id` ON DELETE CASCADE), `role` (`OWNER` | `ADMIN` | `MEMBER`), `created_at`
   - Unique: `(organization_id, user_id)`
   - Index: `(user_id)`
5. **`invitations`**
   - `id` (PK), `organization_id` (FK -> `organizations.id` ON DELETE CASCADE), `email`, `role` (`ADMIN` | `MEMBER`), `token_hash` (unique), `invited_by_id` (FK -> `users.id`), `status` (`PENDING` | `ACCEPTED` | `REVOKED` | `EXPIRED`), `expires_at`, `created_at`
   - Index: `(organization_id, email, status)`
6. **`workflow_templates`**
   - `id` (PK), `organization_id` (FK -> `organizations.id` ON DELETE CASCADE), `name`, `description`, `status` (`DRAFT` | `ACTIVE` | `ARCHIVED`), `created_by_id` (FK -> `users.id`), `created_at`, `updated_at`
   - Unique: `(organization_id, name)`
   - Index: `(organization_id, status)`
7. **`workflow_stages`**
   - `id` (PK), `organization_id` (FK -> `organizations.id` ON DELETE CASCADE), `template_id` (FK -> `workflow_templates.id` ON DELETE CASCADE), `name`, `position` (INT), `is_initial` (BOOLEAN), `is_terminal` (BOOLEAN)
   - Unique: `(template_id, name)`, `(template_id, position)`
   - Index: `(organization_id, template_id)`
8. **`stage_transitions`**
   - `id` (PK), `organization_id` (FK -> `organizations.id` ON DELETE CASCADE), `template_id` (FK -> `workflow_templates.id` ON DELETE CASCADE), `from_stage_id` (FK -> `workflow_stages.id` ON DELETE CASCADE), `to_stage_id` (FK -> `workflow_stages.id` ON DELETE CASCADE), `allowed_roles` (JSON array of roles)
   - Unique: `(template_id, from_stage_id, to_stage_id)`
9. **`workflow_instances`**
   - `id` (PK), `organization_id` (FK -> `organizations.id` ON DELETE CASCADE), `template_id` (FK -> `workflow_templates.id`), `current_stage_id` (FK -> `workflow_stages.id`), `title`, `description`, `priority` (`LOW` | `MEDIUM` | `HIGH` | `URGENT`), `due_at` (nullable), `assignee_id` (nullable FK -> `users.id`), `created_by_id` (FK -> `users.id`), `completed_at` (nullable), `created_at`, `updated_at`
   - Indexes: `(organization_id, current_stage_id)`, `(organization_id, assignee_id)`, `(organization_id, due_at)`, `(organization_id, created_at)`
10. **`comments`**
    - `id` (PK), `organization_id` (FK -> `organizations.id` ON DELETE CASCADE), `instance_id` (FK -> `workflow_instances.id` ON DELETE CASCADE), `author_id` (FK -> `users.id`), `body` (TEXT), `created_at`, `updated_at`
    - Index: `(organization_id, instance_id, created_at)`
11. **`activity_events`**
    - `id` (PK), `organization_id` (FK -> `organizations.id` ON DELETE CASCADE), `instance_id` (nullable FK -> `workflow_instances.id` ON DELETE SET NULL), `actor_id` (FK -> `users.id`), `event_type`, `metadata` (JSON), `created_at`
    - Index: `(organization_id, created_at)`, `(organization_id, instance_id, created_at)`
12. **`notifications`**
    - `id` (PK), `organization_id` (FK -> `organizations.id` ON DELETE CASCADE), `user_id` (FK -> `users.id` ON DELETE CASCADE), `instance_id` (nullable FK -> `workflow_instances.id` ON DELETE SET NULL), `title`, `message`, `is_read` (BOOLEAN default false), `created_at`
    - Index: `(organization_id, user_id, is_read, created_at)`

## Multi-Tenancy Integrity Notes
- Storing `organization_id` directly on child tables (`workflow_stages`, `stage_transitions`, `comments`, `activity_events`, `notifications`) avoids deep multi-hop joins for authorization checks and allows compound `(id, organization_id)` scoping on every query.
