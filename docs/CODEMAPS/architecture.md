<!-- Generated: 2026-12-05 | Files scanned: 86 | Token estimate: ~520 -->
# zenFlow System Architecture

Single-repository full-stack TypeScript web application (React 19 SPA + Express 4 API/SSE server) with Firebase Auth, Cloud Firestore (Admin SDK), local JSON fallback, and two-way ClickUp integration.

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
- `server.ts` (142 lines) — boots persistence, webhook registry, Express app, background archive/snapshot timers, Vite dev middleware or static `dist/`, graceful shutdown + crash flush.
- `server/app.ts` (431 lines) — Express app factory (`createServerApp`), SSE hub (`createSseHub`), auth session/access-request routes, rate limiters.
- `src/main.tsx` (14 lines) — mounts `ErrorBoundary` → `DashboardProvider` → `ClickUpProvider` → `App`.

## Core Invariants
- Single-replica process (`railway.json: numReplicas = 1`): in-memory `AppStore`, `mutationTail`, SSE clients, rate limiters, and ClickUp cache live in-process.
- Direct browser access to Firestore is blocked unconditionally (`firestore.rules`).
- All mutations serialize through `workspaceWrite` (`repo.runMutation`) and re-run `apiSecurity` inside the lock.
- Domain vocabulary and architectural decisions live in `GLOSSARY.md` and `docs/adr/` (`0001-single-replica-in-memory-workspace.md`, `0002-zenflow-authoritative-clickup-sync.md`).
