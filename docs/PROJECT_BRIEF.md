# Project Brief — FlowForge

## 1. Problem Statement
Organizations across industries (engineering teams, HR onboarding, IT helpdesks, university administration, customer operations) frequently track multi-step operational work across scattered emails and spreadsheets. Without enforced workflow stages, clear ownership, audit trails, and tenant separation, tasks stall, unauthorized status edits occur, and leadership lacks accurate metrics.

## 2. Solution Summary
**FlowForge** is a multi-tenant SaaS workflow management platform enabling multiple organizations to operate cleanly in one shared application while keeping data strictly isolated. Authorized admins configure reusable workflow templates (ordered stages + allowed transitions + role rules); members create workflow instances, assign owners, set due dates, execute validated stage transitions, collaborate via comments, and track real-time operational metrics from MySQL.

## 3. Target Use Cases (Cross-Industry)
- Employee onboarding checklists (HR -> IT -> Manager -> Complete)
- IT service management & incident triage (Triage -> Investigation -> Verification -> Resolved)
- Project task & deliverable approvals
- University administrative approvals (Submitted -> Department Review -> Dean Approval -> Closed)
- Customer escalation & internal operations requests

## 4. User Roles (Per Organization)
| Role | Capabilities |
|---|---|
| **Owner** | Full organization control: manage org settings, invite/remove/promote Admins & Members, manage templates, create/transition/assign instances, comment, view audit & dashboard. |
| **Admin** | Manage workflow templates & stages/transitions, invite/manage Members, assign/transition any instance in org, comment, view audit & dashboard. |
| **Member** | View org workflows, create workflow instances, update/transition permitted stages (especially assigned instances), comment, view dashboard & own notifications. |

## 5. Scope & Non-Goals
- **In Scope (MVP / Portfolio Build):**
  - Cookie-based authentication (`HttpOnly`, `SameSite=Lax`, Argon2 password hashing)
  - Multi-organization membership, switcher, and invite/member management
  - Configurable workflow templates (stages + directed stage transitions + role rules + active/archived status)
  - Workflow instances with assignee, priority, due date, validated stage transitions, search/filter/pagination
  - Comments, immutable `ActivityEvent` audit log, in-app notifications
  - Real MySQL-backed operational dashboard (counts, status distribution, overdue count, recent activity)
  - OpenAPI 3.1 documentation (`/api/docs`), Docker Compose local MySQL, GitHub Actions CI
- **Explicit Non-Goals:**
  - Drag-and-drop Turing-complete visual BPMN programming engine
  - Restaurant-specific features
  - External SMTP/billing integrations unless explicitly added later
