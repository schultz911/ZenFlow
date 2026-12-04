# Single-replica in-memory workspace with Firestore Admin persistence

zenFlow keeps the active workspace (`users`, `tasks`, `parentTasks`, `accessRequests`), write-serialization queue, SSE fan-out hub, and rate limiters in a single Node.js process (`railway.json: numReplicas = 1`). Writes persist to Cloud Firestore through `firebase-admin` with an atomic local JSON fallback (`data/store.json`). Direct browser access to Firestore is denied unconditionally in `firestore.rules`.

## Considered options

- Direct Firestore client SDK listeners simplify real-time sync, but they expose collection schemas to the browser, push complex RBAC and ClickUp PAT isolation rules into Firestore Rules, and give up local offline fallback.
- A stateless multi-replica API with Redis pub/sub supports horizontal scaling, but it adds Redis infrastructure and distributed locking overhead that an internal workspace of about 50 to 100 users does not need.

## Consequences

- All mutations serialize through `workspaceWrite` (`repo.runMutation`), preventing TOCTOU races between authorization checks and writes without distributed locks.
- The service must stay pinned to `numReplicas: 1`. Scaling horizontally later requires externalizing state, SSE fan-out, and write serialization.
