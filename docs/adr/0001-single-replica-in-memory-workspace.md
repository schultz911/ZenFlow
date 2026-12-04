# Single-Replica In-Memory Workspace with Firestore Admin Persistence

zenFlow keeps the active workspace (`users`, `tasks`, `parentTasks`, `accessRequests`), write-serialization queue, SSE fan-out hub, and rate limiters in a single Node.js process (`railway.json: numReplicas = 1`), persisting writes to Cloud Firestore via `firebase-admin` with an atomic local JSON fallback (`data/store.json`). Direct browser access to Firestore is denied unconditionally in `firestore.rules`.

## Considered Options

- **Direct Firestore client SDK listeners:** Simpler real-time sync, but exposes collection schemas to the browser, forces complex RBAC/redaction rules into Firestore Rules (where ClickUp PAT isolation and cross-collection cluster checks are brittle), and loses local offline fallback.
- **Stateless multi-replica API + Redis pub/sub:** Enables horizontal scaling, but adds Redis infrastructure, distributed locking, and operational overhead unnecessary for an internal agency workspace of ~50–100 users.

## Consequences

- All mutations serialize cleanly through `workspaceWrite` (`repo.runMutation`), eliminating TOCTOU races between authorization checks and writes without distributed locks.
- The service must remain pinned to `numReplicas: 1`; scaling horizontally later requires externalizing state, SSE fan-out, and write serialization.
