# zenFlow Operational Runbook

## 1. Service Health & Verification

- **Health endpoint:** `GET /api/health` (returns HTTP 200 when Express and storage layer are responsive).
- **Production smoke test:** `node --import tsx tests/smoke-production.ts`
- **Build & start locally:** `npm run build && npm start`

## 2. Cloud Firestore Connectivity & Recovery

- **Symptom:** Header sync badge shows `Offline` or `Database & Compliance` reports local fallback mode.
- **Checks:**
  1. Verify `FIREBASE_SERVICE_ACCOUNT_JSON` (or service account credentials applied via Superadmin `Database & Compliance` modal) is valid JSON with `project_id`, `client_email`, and `private_key`.
  2. Check IAM permissions for the service account (`roles/datastore.user`) and Firestore security rules (`npm run test:rules`).
- **Recovery:**
  - Local disk persistence (`data/workspace.json`) keeps the workspace usable while Firestore is unreachable.
  - Once credentials are restored, trigger **Sync Workspace with Firestore** from `Database & Compliance` (Superadmin only).
  - If a local workspace file is corrupted, the repository preserves a backup and recovers cleanly on restart.

## 3. ClickUp Sync & Webhook Recovery

- **Symptom:** Tasks fail to sync to ClickUp or time-tracking webhooks stop updating billable hours.
- **Checks:**
  1. Confirm the member's ClickUp Personal API Token is valid in `Database & Compliance -> ClickUp`.
  2. Check webhook registration status and last event timestamp in `Database & Compliance -> ClickUp`.
  3. Confirm webhook requests include valid HMAC signatures (unsigned/tampered payloads are rejected with HTTP 401).
- **Recovery:**
  - Re-register the team webhook from `Database & Compliance -> ClickUp` (serialized automatically; non-superadmin custom endpoints are ignored).
  - Failed pipeline bundle creates preserve local commits and reuse confirmed parent/child IDs on retry.

## 4. Emergency Nuclear Database Purge (Superadmin Only)

- Exclusive to `SUPERADMIN_EMAIL` (`POST /api/firestore/purge`, HTTP 403 for all other roles).
- Requires either a continuous 5-second hold or typing `PURGE` in the confirmation dialog.
- Preserves the root Superadmin account and emits an immutable SOC2 audit event (`database_purged`).
- If a purge fails mid-flight, retry state is retained across restarts so it can be resumed safely.
