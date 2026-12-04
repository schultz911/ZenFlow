<!-- Generated: 2026-12-05 | Files scanned: 86 | Token estimate: ~520 -->
# zenFlow System Architecture

Single-repo full-stack TypeScript app (React 19 SPA + Express 4 API/SSE server), Firebase Auth, Cloud Firestore (Admin SDK), local JSON fallback, two-way ClickUp sync.

## System Topology

```text
Browser (React 19 + Vite 6 + Tailwind 4)
  |-- Google Sign-In (Firebase Web Auth) -> ID Token
  |-- POST /api/auth/session (Bearer + x-zenflow-request: 1) -> HttpOnly SameSite=Strict cookie
  |-- REST /api/* (cookie + x-zenflow-request: 1)
  |-- SSE  GET /api/events (real-time snapshots + broadcasts)
  v
Express 4 Server (server.ts -> server/app.ts, single replica)
  |-- Security headers + CSP + case-sensitive routing + trust proxy (1 hop)
  |-- Rate limiters (auth 20/m, firestore 10/m, general 120/m)
  |-- createApiSecurity (JWT verify -> member lookup -> RBAC -> payload redaction)
  |-- workspaceWrite (serialized repo.runMutation + TOCTOU re-authorization)
  v
Domain & Services
  |-- Routes: server/routes/{users,tasks,admin}.ts
  |-- ClickUp Service: server/clickup.ts + server/webhooks.ts (HMAC-SHA256)
  |-- Crypto: server/crypto.ts (AES-256-GCM when ZENFLOW_SECRETS_KEY set)
  v
WorkspaceRepository (server/store.ts)
  |-- Primary: Cloud Firestore via firebase-admin (firestore.rules = default-deny client)
  |-- Local Fallback / Cache: data/{store.json,compliance-audit.jsonl,webhooks.json,analytics/}
```

## Entry Points
- `server.ts` (142) — boot persistence, webhook registry, Express app, archive/snapshot timers, Vite dev or static `dist/`, shutdown + crash flush.
- `server/app.ts` (431) — Express factory (`createServerApp`), SSE hub (`createSseHub`), auth/access-request routes, rate limiters.
- `src/main.tsx` (14) — mount `ErrorBoundary` → `DashboardProvider` → `ClickUpProvider` → `App`.

## Core Invariants
- Single replica (`railway.json: numReplicas = 1`): `AppStore`, `mutationTail`, SSE clients, rate limiters, ClickUp cache live in-process.
- Direct browser Firestore access denied unconditionally (`firestore.rules`).
- All mutations serialize via `workspaceWrite` (`repo.runMutation`), re-run `apiSecurity` inside lock.
- Vocabulary + ADRs: `GLOSSARY.md`, `docs/adr/` (`0001-single-replica-in-memory-workspace.md`, `0002-zenflow-authoritative-clickup-sync.md`).
