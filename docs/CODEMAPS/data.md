<!-- Generated: 2026-12-05 | Files scanned: 86 | Token estimate: ~580 -->
# Data & Persistence Model

## Primary Store: Cloud Firestore (`server/store.ts`)
Backend `firebase-admin` SDK only (`firestore.rules` denies all client SDK reads/writes).

| Collection | Document ID | Purpose |
| --- | --- | --- |
| `users` | `user-*` | Members, role flags, cluster links (`creativeDirectorId`, `clusterLeadId`), encrypted `clickupApiKey` (`enc:v1:...`) |
| `tasks` | `task-*` / `parent-*-{content,design}` | Deliverables, assignees (`userId`, `assigneeIds`), status, timers, `disciplineMetadata`, ClickUp IDs, `activityLog` (max 15) |
| `parent_tasks` | `parent-*` | Canonical brief (`title`, `brief`, `brandGuidelines`, `clickupParentTaskId`, desc hash) |
| `access_requests` | `req-*` | Pending/approved/dismissed `@zensciences.com` requests |
| `analytics_snapshots` | `YYYY-MM-DD` (+ `chunks/*`) | Daily 23:59 `Asia/Kolkata` frozen snapshots chunked at 500 KB |
| `compliance_audit_logs` | `audit-*` | Security, user, task, webhook audit events |
| `server_secrets` | `clickup_webhooks` | ClickUp webhook IDs, endpoints, encrypted HMAC secrets (`enc:v1:...`) |
| `workspace_meta` | `pending_purge` | Crash-safe retry marker during Superadmin purge |

## Local Disk Store (`ZENFLOW_DATA_DIR` or `./data/`, `mode: 0o600`)
- `store.json` — atomic temp+rename debounced backup (`users`, `tasks`, `parentTasks`, `accessRequests`)
- `compliance-audit.jsonl` — append-only NDJSON audit log (reverse-tail via `server/resources.ts`)
- `webhooks.json` — local mirror of `server_secrets/clickup_webhooks`
- `analytics/YYYY-MM-DD.json` — local daily snapshots when offline
- `purge-pending` — crash-recovery marker for interrupted purge
- `serviceAccountKey.json` — optional credentials from Superadmin modal

## Core Entities & Relationships (`src/types.ts`)
```text
User (Creative Director / Cluster Lead)
  1 --- * User (creativeDirectorId / clusterLeadId)
  1 --- * Task (owningClusterId, userId, assigneeIds[])

ParentTask (canonical bundle brief)
  1 --- * Task (parentTaskId, isSubtask !== true)
Task (source)
  1 --- * Task (parentTaskId, isSubtask === true; isolated from parent brief/link sync)
```

## Startup Migrations & Encryption
- `migrateLegacyRolesInStore` — strip removed roles (`video`, `ui_ux`, `research`), fold legacy metadata/attachments via `foldLegacyDisciplineMetadata`.
- `deduplicateUsersInStore` — merge duplicate emails, remap assignees.
- `hydrateSubtasksFromParents` — sync canonical parent brief/brandGuidelines into child tasks.
- `server/crypto.ts` — AES-256-GCM (`enc:v1:<iv>:<tag>:<ciphertext>`, SHA-256 key from `ZENFLOW_SECRETS_KEY`) for `users.*.clickupApiKey` + `WebhookRegistry` secrets.
