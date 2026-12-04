<!-- Generated: 2026-12-05 | Files scanned: 86 | Token estimate: ~780 -->
# Backend Architecture

## Middleware Chain (`server/app.ts`)
1. `compression` (disabled on `/api/events`)
2. Security headers & CSP (`frame-ancestors 'none'`, `object-src 'none'`, HSTS on `req.secure`)
3. Request logger (`/api/*` excluding `/api/events`)
4. `express.json({ limit: '1mb' })` + `rawBody` capture for `/api/clickup/webhook`
5. `apiGeneralLimiter` (120 req/min/IP, exempts `/events` & `/clickup/webhook`)
6. Pre-auth routes: `POST /api/auth/session`, `DELETE /api/auth/session`, `POST /api/auth/request-access`
7. `createApiSecurity` (`server/security.ts`) — JWT verify, member lookup, CSRF (`sameOriginMutation`), RBAC matrix, `redactPayload` response wrapper
8. `workspaceWrite` — wraps mutating handlers in `repo.runMutation`, re-runs `apiSecurity`, blocks writes if `repo.purgeNeedsRetry()`

## API Routes

### Core & Realtime (`server/app.ts`)
- `POST   /api/auth/session`         → verify Google Bearer → set `zenflow_identity` HttpOnly cookie
- `DELETE /api/auth/session`         → clear session cookie
- `POST   /api/auth/request-access`  → `@zensciences.com` gate → `repo.saveAccessRequest` + manager SSE
- `GET    /api/health`               → `200 ok` or `503 degraded` (`purge_pending`)
- `GET    /api/state`                → ETag workspace `{ users, tasks }`
- `GET    /api/events`               → SSE stream (per-connection expiry & member revocation check)
- `GET    /api/analytics/snapshots`  → date-validated (`YYYY-MM-DD`) historical snapshot

### Users & Access (`server/routes/users.ts`)
- `POST   /api/auth/verify-email`       → resolve authenticated caller profile (bootstraps Superadmin)
- `GET    /api/users`                   → ETag redacted member list
- `POST   /api/users`                   → manager-gated create (cluster-pinned for non-admin CD/CL)
- `PUT    /api/users/:id`               → role/profile/ClickUp update or Superadmin email merge
- `DELETE /api/users/:id`               → atomic member deletion + task cleanup (`saveMemberDeletion`)
- `POST   /api/users/remap-tasks`       → Superadmin task reassignment across users
- `GET    /api/access-requests`         → manager-gated pending requests
- `POST   /api/access-requests/:id/dismiss` → manager-gated dismissal

### Tasks (`server/routes/tasks.ts`)
- `GET    /api/tasks`                   → ETag task list + debounced auto-archive
- `POST   /api/tasks`                   → create task (strict string `userId`, strips parent IDs)
- `POST   /api/tasks/pipeline-bundle`   → atomic `ParentTask` + Content/Design subtasks + ClickUp sync
- `POST   /api/tasks/:id/duplicate`     → delegated subtask (`isSubtask: true`, isolated from parent sync)
- `PUT    /api/tasks/:id`               → optimistic concurrency (`expectedUpdatedAt`), timers, canonical sibling sync
- `DELETE /api/tasks/:id`               → delete task or partial unassign (`?removeAssigneeId=`)
- `POST   /api/tasks/reorder`           → atomic batch reorder/status/assignee update

### ClickUp (`server/clickup.ts`)
- `POST   /api/clickup/verify`             → validate PAT against ClickUp `/user`
- `GET/POST /api/clickup/spaces`           → caller-PAT spaces list / create (manager or pipeline creator)
- `GET    /api/clickup/members`            → caller-PAT workspace members
- `GET    /api/clickup/folders-and-lists`  → `sanitizeClickupId(spaceId)` lookup
- `GET    /api/clickup/custom-fields`      → `sanitizeClickupId(listId)` task type options
- `POST   /api/clickup/lists`              → create list (manager or pipeline creator)
- `POST   /api/clickup/sync-user-tasks`    → sync member board using caller PAT
- `POST   /api/clickup/webhook`            → HMAC-SHA256 verified inbound webhook (status/assignee/time)
- `POST   /api/clickup/webhook/register`   → Superadmin-only serialized registration
- `GET    /api/clickup/webhook/status`     → webhook status (no secret)
- `DELETE /api/clickup/webhook/:id`        → Superadmin-only webhook removal

### Admin & Compliance (`server/routes/admin.ts`)
- `GET    /api/audit/logs`              → manager-gated recent audit log tail
- `GET    /api/audit/download`          → manager-gated NDJSON stream
- `GET    /api/firestore/status`        → connection/sync status
- `POST   /api/firestore/credentials`   → Superadmin service account save + sync
- `POST   /api/firestore/sync`          → Superadmin manual remote sync
- `POST   /api/firestore/purge`         → Superadmin nuclear purge (retains Superadmin, retryable)

## Key Files
- `server/security.ts` (323), `server/firebaseAuth.ts` (39), `server/crypto.ts` (52)
- `server/routes/tasks.ts` (1247), `server/routes/users.ts` (559), `server/routes/admin.ts` (117), `server/routes/validation.ts` (93)
- `server/clickup.ts` (1298), `server/clickupConstants.ts` (72), `server/webhooks.ts` (82)
- `server/store.ts` (1042), `server/storeTypes.ts` (63), `server/resources.ts` (58)
