# zenFlow operational runbook

## 1. Service health and verification

`GET /api/health` returns HTTP `200` when Express and workspace storage are ready, and HTTP `503` with `reason: "purge_pending"` while workspace writes are paused after an incomplete purge.

Run the production smoke test with `node --import tsx tests/smoke-production.ts`, or build and start locally with `npm run build && npm start`.

zenFlow stores workspace state, SSE subscribers, rate limiters, and the write-serialization queue in process memory. Keep `numReplicas: 1` in `railway.json`, and do not scale horizontally until shared state and pub/sub are externalized.

Set `ZENFLOW_REQUIRE_CLOUD=1` in Railway if you want production startup to abort when Firestore fails to connect or `ZENFLOW_SECRETS_KEY` is unset.

## 2. Cloud Firestore connectivity and recovery

Look for the header sync badge showing `Offline`, `Database & Compliance` reporting local fallback mode, or startup logs printing `[Startup Warning] Firestore is not connected in production`.

Checks:
1. Verify `FIREBASE_SERVICE_ACCOUNT_KEY` (JSON string, base64, file path, or credentials applied in the Superadmin `Database & Compliance` modal) contains valid `project_id`, `client_email`, and `private_key` fields.
2. Check IAM permissions for the service account (`roles/datastore.user`) and confirm default-deny `firestore.rules` are deployed (`npm run test:rules`).

Recovery:
- Local disk persistence (`data/store.json`, inside `ZENFLOW_DATA_DIR` when configured) keeps the workspace usable while Firestore is unreachable.
- Once credentials are restored, trigger `Sync Workspace with Firestore` in `Database & Compliance` (Superadmin only).
- If `data/store.json` is corrupted on startup, the server preserves the original file and does not overwrite it.

## 3. ClickUp sync and webhook recovery

Use this checklist when tasks stop syncing to ClickUp or time-tracking webhooks stop updating billable hours.

Checks:
1. Confirm the member's ClickUp Personal API Token is valid in `Database & Compliance -> ClickUp`.
2. Check webhook registration status and last event timestamp in `Database & Compliance -> ClickUp`.
3. Confirm webhook requests include valid HMAC signatures (`x-signature`); unsigned or tampered payloads return HTTP `401`.

Recovery:
- Re-register the team webhook from `Database & Compliance -> ClickUp` (Superadmin only; concurrent registrations are serialized).
- Failed pipeline bundle creates preserve local commits and reuse confirmed parent and child IDs on retry.

## 4. Deploy rollback, backup/restore, and secret rotation

Deploy rollback on Railway:
1. Open Railway Dashboard, go to Deployments, select the last known-good deployment, and click Redeploy (or revert the commit on `main` and push).
2. Confirm `GET /api/health` returns `200` and check startup logs for Firestore connectivity and `ZENFLOW_SECRETS_KEY`.

Firestore backup and restore:
- Before high-impact releases or purges, export `users`, `tasks`, `parent_tasks`, `access_requests`, `analytics_snapshots`, `server_secrets`, and `compliance_audit_logs` via `gcloud firestore export gs://<backup-bucket>/<timestamp>` (or keep automated GCP Firestore daily PITR/backups enabled).
- Restore with `gcloud firestore import gs://<backup-bucket>/<timestamp>`, then restart zenFlow or run Superadmin `Sync Workspace with Firestore` so in-memory state reloads.

Rotating `ZENFLOW_SECRETS_KEY`:
- `ZENFLOW_SECRETS_KEY` encrypts member ClickUp PATs and webhook secrets (`enc:v1:...`) at rest. Changing the key without re-encrypting stored `users.*.clickupApiKey` values makes existing PATs unreadable (`decryptSecret` fails without crashing), and members must re-enter their PAT in `Database & Compliance -> ClickUp`.
- To rotate without user re-entry, decrypt stored PATs under the old key during a maintenance window, update `ZENFLOW_SECRETS_KEY`, re-encrypt and save `users`, and restart the service.

## 5. Emergency database purge (Superadmin only)

Only `SUPERADMIN_EMAIL` can call `POST /api/firestore/purge` (all other roles receive HTTP `403`). Confirmation requires a continuous 5-second hold or typing `PURGE` in the dialog. The purge keeps the root Superadmin account and writes an audit event (`database_purged`). If a purge fails mid-flight, the `purge-pending` marker persists across restarts and `GET /api/health` returns `503` until the purge is retried and completed.

## 6. Environment variables reference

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
