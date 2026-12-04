<!-- Generated: 2026-12-05 | Files scanned: 86 | Token estimate: ~580 -->
# Data & Persistence Model

## Primary Store: Cloud Firestore (`server/store.ts`)
Accessed exclusively by backend `firebase-admin` SDK (`firestore.rules` denies all client SDK reads/writes unconditionally).

| Collection | Document ID | Purpose |
| --- | --- | --- |
| `users` | `user-*` | Team members, role flags, cluster links (`creativeDirectorId`, `clusterLeadId`), encrypted `clickupApiKey` (`enc:v1:...`) |
| `tasks` | `task-*` / `parent-*-{content,design}` | Deliverables, assignees (`userId`, `assigneeIds`), status, timers, `disciplineMetadata`, ClickUp IDs, `activityLog` (max 15) |
| `parent_tasks` | `parent-*` | Canonical shared campaign brief (`title`, `brief`, `brandGuidelines`, `clickupParentTaskId`, description hash) |
| `access_requests` | `req-*` | Pending/approved/dismissed `@zensciences.com` onboarding requests |
| `analytics_snapshots` | `YYYY-MM-DD` (+ `chunks/*`) | Daily end-of-day (23:59 `Asia/Kolkata`) frozen utilization/workload snapshots chunked at 500 KB |
| `compliance_audit_logs` | `audit-*` | Security, user, task, and webhook audit events |
| `server_secrets` | `clickup_webhooks` | Registered ClickUp webhook IDs, endpoints, and encrypted HMAC secrets (`enc:v1:...`) |
| `workspace_meta` | `pending_purge` | Crash-safe retry marker set during Superadmin database purge |

## Local Disk Store (`ZENFLOW_DATA_DIR` or `./data/`, `mode: 0o600`)
- `store.json` — atomic temp+rename debounced workspace backup (`users`, `tasks`, `parentTasks`, `accessRequests`)
- `compliance-audit.jsonl` — append-only NDJSON audit log (reverse-tail read via `server/resources.ts`)
- `webhooks.json` — local mirror of `server_secrets/clickup_webhooks`
- `analytics/YYYY-MM-DD.json` — local daily snapshots when Firestore is offline
- `purge-pending` — local crash-recovery marker for interrupted purges
- `serviceAccountKey.json` — optional credentials uploaded via Superadmin modal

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
- `migrateLegacyRolesInStore` — strips removed roles (`video`, `ui_ux`, `research`), folds legacy metadata/attachments via `foldLegacyDisciplineMetadata`.
- `deduplicateUsersInStore` — merges duplicate emails and remaps task assignees.
- `hydrateSubtasksFromParents` — syncs canonical parent brief/brandGuidelines into child tasks.
- `server/crypto.ts` — AES-256-GCM (`enc:v1:<iv>:<tag>:<ciphertext>`, SHA-256 key derivation from `ZENFLOW_SECRETS_KEY`) for `users.*.clickupApiKey` and `WebhookRegistry` secrets.
