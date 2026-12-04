# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Internal ZenSciences agency teams:
- Creative Directors, Cluster Leads, Business Leads, and Team Leads oversee delivery boards, balance daily cognitive load, assign work from shared pipelines, and review deliverables.
- Account Managers (Accounts) create pipeline deliverables, track client accounts and projects, and monitor delivery status without editing specialist boards.
- Content and Design Specialists execute assigned tasks across swimlanes, log billable hours, and delegate subtasks across boards.
- Superadmin and Administrators provision accounts, manage roles and Firebase/ClickUp connections, and audit compliance logs.

## Product purpose

zenFlow is an internal real-time workload orchestration app for ZenSciences. It prevents team overload, surfaces idle capacity, and coordinates creative delivery across Content, Design, and Accounts so leads can spot capacity bottlenecks before deadlines slip, allocate work fairly without manual status chasing, and keep ClickUp deliverables in sync.

## Positioning

zenFlow pairs cognitive-load scoring (`Low = 1`, `Medium = 1.5`, `High = 2`), WIP limit alarms, and a live cross-board Free Pool (`< 3h/day` assigned) with two-way ClickUp parent and subtask synchronization.

## Operating context

- Daily agency ops run across multi-stage swimlanes (`Pipeline`, `Retainer`, `To Do`, `In Progress`, `In Review`, `Done & Archived`) and centralized `TeamPipeline` queues.
- Pipeline deliverables generate canonical `ParentTask` records (shared brief and brand guidelines link) synced to ClickUp with hash-based conflict protection.
- Server-Sent Events (SSE) keep boards live across tabs, backed by optimistic UI and offline FIFO replay.
- Authentication uses Google Identity (`HttpOnly`, `SameSite=Strict` session cookies), with Google Cloud Firestore as primary persistence, atomic local fallback (`data/store.json`), and append-only SOC2 compliance audit logs (`data/compliance-audit.jsonl`).

## Capabilities and constraints

- Internal ZenSciences tool only, with no external client-facing views or multi-tenant SaaS requirements.
- Server-owned Firestore security rules (`allow read, write: if false` for direct client access) and strict role-based permissions for board editing, pipeline creation, user provisioning, and superadmin-only database purge.
- Working-day daily estimated hour splits, team utilization (at least 3 assigned hours per day), individual and team efficiency (estimated hours divided by billable hours for completed work with both values), and executive analytics with locked historical snapshots.
- Light and dark modes must stay in parity across all surfaces.

## Brand commitments

zenFlow is built by ZenSciences and must preserve ZenSciences identity, light and dark mode parity, and zero-trust RBAC with a SOC2 audit trail.

## Evidence on hand

- Production codebase: `src/` (React 19, TypeScript, Tailwind CSS v4, Motion), `server.ts`, and `server/` (Express 4, Node 22, Firebase Admin).
- Documentation: `README.md`, `AGENTS.md`, `GLOSSARY.md`, `docs/RUNBOOK.md`, `docs/CONTRIBUTING.md`, `docs/READINESS.md`, `docs/UI-REFINEMENT.md`, `docs/CODEMAPS/`, and `docs/adr/`.
- Automated test suite: `tests/` (unit, RBAC security, session, SSE/audit resources, analytics, shared pipelines, Firestore rules emulator, UI preview).

## Product principles

1. Protect cognitive capacity first by surfacing load pressure, WIP breaches, and underutilized capacity (`< 3h/day`) before work is assigned.
2. Keep one source of truth per deliverable on canonical parent tasks and sync cleanly with ClickUp to avoid duplicating briefs across teams.
3. Show each role the controls and scope it owns, enforcing RBAC without cluttering specialist views with admin noise.
4. Favor real-time accuracy, zero-trust auditability, and fast daily scanning in both light and dark modes.
