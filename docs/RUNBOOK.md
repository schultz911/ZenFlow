# zenFlow Operational Runbook

## 1. Service Health & Verification

- **Health endpoint:** `GET /api/health` (returns HTTP `200` when Express and workspace storage are ready; returns HTTP `503` with `reason: "purge_pending"` while workspace writes are paused after an incomplete purge).
- **Production smoke test:** `node --import tsx tests/smoke-production.ts`
- **Build & start locally:** `npm run build && npm start`
- **Single-replica invariant:** zenFlow keeps workspace state, SSE subscribers, rate limiters, and the write-serialization queue in process memory. Keep `numReplicas: 1` in `railway.json` (never scale horizontally without externalizing shared state and pub/sub).
- **Strict production boot (`ZENFLOW_REQUIRE_CLOUD=1`):** Set `ZENFLOW_REQUIRE_CLOUD=1` in Railway to abort startup if Firestore fails to connect or `ZENFLOW_SECRETS_KEY` is unset.

## 2. Cloud Firestore Connectivity & Recovery

- **Symptom:** Header sync badge shows `Offline`, `Database & Compliance` reports local fallback mode, or startup logs emit `[Startup Warning] Firestore is not connected in production`.
- **Checks:**
  1. Verify `FIREBASE_SERVICE_ACCOUNT_KEY` (JSON string, base64, or file path — or credentials applied via Superadmin `Database & Compliance` modal) contains valid `project_id`, `client_email`, and `private_key`.
  2. Check IAM permissions for the service account (`roles/datastore.user`) and confirm default-deny `firestore.rules` are deployed (`npm run test:rules`).
- **Recovery:**
  - Local disk persistence (`data/store.json`, inside `ZENFLOW_DATA_DIR` when configured) keeps the workspace usable while Firestore is unreachable.
  - Once credentials are restored, trigger **Sync Workspace with Firestore** from `Database & Compliance` (Superadmin only).
  - If `data/store.json` is corrupted on startup, the server preserves the original file rather than overwriting it.

## 3. ClickUp Sync & Webhook Recovery

- **Symptom:** Tasks fail to sync to ClickUp or time-tracking webhooks stop updating billable hours.
- **Checks:**
  1. Confirm the member's ClickUp Personal API Token is valid in `Database & Compliance -> ClickUp`.
  2. Check webhook registration status and last event timestamp in `Database & Compliance -> ClickUp`.
  3. Confirm webhook requests include valid HMAC signatures (`x-signature`; unsigned or tampered payloads are rejected with HTTP `401`).
- **Recovery:**
  - Re-register the team webhook from `Database & Compliance -> ClickUp` (Superadmin only; concurrent registrations are serialized).
  - Failed pipeline bundle creates preserve local commits and reuse confirmed parent/child IDs on retry.

## 4. Deploy Rollback, Backup/Restore & Secret Rotation

- **Deploy rollback (Railway):**
  1. In Railway Dashboard → Deployments, select the last known-good deployment and click **Redeploy** (or revert the commit on `main` and push).
  2. Verify `GET /api/health` returns `200` and check startup logs for Firestore connectivity and `ZENFLOW_SECRETS_KEY`.
- **Firestore backup & restore:**
  - Before high-impact releases or purges, export Firestore collections (`users`, `tasks`, `parent_tasks`, `access_requests`, `analytics_snapshots`, `server_secrets`, `compliance_audit_logs`) via `gcloud firestore export gs://<backup-bucket>/<timestamp>` (or keep automated GCP Firestore daily PITR/backups enabled).
  - Restore with `gcloud firestore import gs://<backup-bucket>/<timestamp>`, then restart zenFlow (or trigger Superadmin **Sync Workspace with Firestore**) so in-memory state reloads cleanly.
- **`ZENFLOW_SECRETS_KEY` rotation:**
  - `ZENFLOW_SECRETS_KEY` encrypts member ClickUp PATs (`enc:v1:...`) at rest. Changing the key without re-encrypting stored `users.*.clickupApiKey` values will make existing PATs unreadable (`decryptSecret` fails cleanly without crashing) and members will need to re-enter their PAT in `Database & Compliance -> ClickUp`.
  - To rotate cleanly: export or decrypt stored PATs under the old key during a maintenance window, update `ZENFLOW_SECRETS_KEY`, re-encrypt and save `users`, then restart the service.

## 5. Emergency Nuclear Database Purge (Superadmin Only)

- Exclusive to `SUPERADMIN_EMAIL` (`POST /api/firestore/purge`, HTTP `403` for all other roles).
- Requires either a continuous 5-second hold or typing `PURGE` in the confirmation dialog.
- Preserves the root Superadmin account and emits an immutable audit event (`database_purged`).
- If a purge fails mid-flight, retry state (`purge-pending` marker) is retained across restarts and `GET /api/health` returns `503` until the purge is retried and completed.

## 6. Environment Variables Reference

<!-- AUTO-GENERATED:start env (source: .env.example) -->
| Variable | Required | Description |
| --- | --- | --- |
| `APP_URL` | No | Public URL where zenFlow is hosted |
| `PORT` | No | HTTP listen port (default: `3000`) |
| `NODE_ENV` | No | Runtime mode (`production` in Railway/Docker) |
| `FIREBASE_SERVICE_ACCOUNT_KEY` | Prod | Firebase Admin service account JSON string, base64, or file path |
| `ZENFLOW_DATA_DIR` | No | Persistent volume directory for `store.json`, `compliance-audit.jsonl`, `webhooks.json`, and `analytics/` |
| `ZENFLOW_SECRETS_KEY` | Prod | AES-256-GCM key for encrypting ClickUp PATs and webhook secrets at rest |
| `ZENFLOW_REQUIRE_CLOUD` | No | Set to `1` in production to fail fast on boot if Firestore or `ZENFLOW_SECRETS_KEY` is missing |
| `ZENFLOW_SUPERADMIN_EMAIL` | No | Server Superadmin email override (default: `kiran.s@zensciences.com`) |
| `VITE_SUPERADMIN_EMAIL` | No | Client Superadmin email override matching `ZENFLOW_SUPERADMIN_EMAIL` |
<!-- AUTO-GENERATED:end env -->
