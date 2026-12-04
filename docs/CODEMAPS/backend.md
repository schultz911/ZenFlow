<!-- Generated: 2026-12-05 | Files scanned: 86 | Token estimate: ~780 -->
# Backend Architecture

## Middleware Chain (`server/app.ts`)
1. `compression` (off on `/api/events`)
2. Security headers + CSP (`frame-ancestors 'none'`, `object-src 'none'`, HSTS on `req.secure`)
3. Request logger (`/api/*`, skip `/api/events`)
4. `express.json({ limit: '1mb' })` + `rawBody` for `/api/clickup/webhook`
5. `apiGeneralLimiter` (120/min/IP, skip `/events`, `/clickup/webhook`)
6. Pre-auth: `POST /api/auth/session`, `DELETE /api/auth/session`, `POST /api/auth/request-access`
7. `createApiSecurity` (`server/security.ts`) — JWT verify, member lookup, CSRF (`sameOriginMutation`), RBAC, `redactPayload` wrapper
8. `workspaceWrite` — `repo.runMutation`, re-run `apiSecurity`, block if `repo.purgeNeedsRetry()`

## API Routes

### Core & Realtime (`server/app.ts`)
- `POST   /api/auth/session`         → verify Google Bearer → set `zenflow_identity` HttpOnly cookie
- `DELETE /api/auth/session`         → clear session cookie
- `POST   /api/auth/request-access`  → `@zensciences.com` gate → `repo.saveAccessRequest` + manager SSE
- `GET    /api/health`               → `200 ok` or `503 degraded` (`purge_pending`)
- `GET    /api/state`                → ETag `{ users, tasks }`
- `GET    /api/events`               → SSE stream (per-connection expiry + member check)
- `GET    /api/analytics/snapshots`  → `YYYY-MM-DD` historical snapshot

### Users & Access (`server/routes/users.ts`)
- `POST   /api/auth/verify-email`       → resolve caller (bootstraps Superadmin)
- `GET    /api/users`                   → ETag redacted members
- `POST   /api/users`                   → manager create (cluster-pinned for non-admin CD/CL)
- `PUT    /api/users/:id`               → profile/ClickUp update or Superadmin email merge
- `DELETE /api/users/:id`               → atomic member delete + task cleanup (`saveMemberDeletion`)
- `POST   /api/users/remap-tasks`       → Superadmin task remap
- `GET    /api/access-requests`         → manager pending requests
- `POST   /api/access-requests/:id/dismiss` → manager dismiss

### Tasks (`server/routes/tasks.ts`)
- `GET    /api/tasks`                   → ETag tasks + debounced auto-archive
- `POST   /api/tasks`                   → create task (string `userId`, strip parent IDs)
- `POST   /api/tasks/pipeline-bundle`   → atomic `ParentTask` + Content/Design subtasks + ClickUp sync
- `POST   /api/tasks/:id/duplicate`     → delegated subtask (`isSubtask: true`, no parent sync)
- `PUT    /api/tasks/:id`               → optimistic lock (`expectedUpdatedAt`), timers, canonical sibling sync
- `DELETE /api/tasks/:id`               → delete task or partial unassign (`?removeAssigneeId=`)
- `POST   /api/tasks/reorder`           → atomic batch reorder/status/assignee update

### ClickUp (`server/clickup.ts`)
- `POST   /api/clickup/verify`             → validate PAT via ClickUp `/user`
- `GET/POST /api/clickup/spaces`           → caller-PAT list/create spaces (manager or pipeline creator)
- `GET    /api/clickup/members`            → caller-PAT members
- `GET    /api/clickup/folders-and-lists`  → `sanitizeClickupId(spaceId)` lookup
- `GET    /api/clickup/custom-fields`      → `sanitizeClickupId(listId)` task types
- `POST   /api/clickup/lists`              → create list (manager or pipeline creator)
- `POST   /api/clickup/sync-user-tasks`    → sync board with caller PAT
- `POST   /api/clickup/webhook`            → HMAC-SHA256 inbound webhook (status/assignee/time)
- `POST   /api/clickup/webhook/register`   → Superadmin serialized register
- `GET    /api/clickup/webhook/status`     → webhook status (no secret)
- `DELETE /api/clickup/webhook/:id`        → Superadmin delete

### Admin & Compliance (`server/routes/admin.ts`)
- `GET    /api/audit/logs`              → manager audit tail
- `GET    /api/audit/download`          → manager NDJSON stream
- `GET    /api/firestore/status`        → connection/sync status
- `POST   /api/firestore/credentials`   → Superadmin save service account + sync
- `POST   /api/firestore/sync`          → Superadmin manual sync
- `POST   /api/firestore/purge`         → Superadmin purge (keeps Superadmin, retryable)

## Key Files
- `server/security.ts` (323), `server/firebaseAuth.ts` (39), `server/crypto.ts` (52)
- `server/routes/tasks.ts` (1247), `server/routes/users.ts` (559), `server/routes/admin.ts` (117), `server/routes/validation.ts` (93)
- `server/clickup.ts` (1298), `server/clickupConstants.ts` (72), `server/webhooks.ts` (82)
- `server/store.ts` (1042), `server/storeTypes.ts` (63), `server/resources.ts` (58)
