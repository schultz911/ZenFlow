<!-- Generated: 2026-12-05 | Files scanned: 86 | Token estimate: ~480 -->
# Dependencies & External Integrations

## Runtime Dependencies (`package.json`, Node >= 22)
- **Server:** `express` (^4.21.2), `compression` (^1.8.1), `firebase-admin` (^14.3.0)
- **Client:** `react` (^19.0.1), `react-dom` (^19.0.1), `firebase` (^12.18.0), `motion` (^12.23.24), `lucide-react` (^0.546.0), `write-excel-file` (^4.1.1)
- **Override:** `@grpc/grpc-js` (>=1.14.5)

## Build, Lint & Test Tooling (DevDependencies)
- **Build:** `vite` (^6.2.3), `@tailwindcss/vite` (^4.1.14), `tailwindcss` (^4.1.14), `esbuild` (^0.25.0), `typescript` (~5.8.2), `tsx` (^4.21.0)
- **Testing:** Node test runner (`node --import tsx --test`), `playwright` (^1.62.1), `firebase-tools` (^15.34.1), `@firebase/rules-unit-testing` (^5.0.2), `@google-cloud/firestore` (^9.1.0)

## External Services & Boundaries
1. **Firebase Auth (`src/lib/firebase.ts`, `server/firebaseAuth.ts`)**
   - Client: Google OAuth popup (`firebase-applet-config.json`).
   - Server: verify ID tokens via `firebase-admin/auth` (`email_verified: true`, `sign_in_provider: 'google.com'`).
2. **Cloud Firestore (`server/store.ts`, `firestore.rules`)**
   - Admin SDK via `FIREBASE_SERVICE_ACCOUNT_KEY` / `GOOGLE_APPLICATION_CREDENTIALS` / `data/serviceAccountKey.json`.
   - Default-deny client rules (`allow read, write: if false`).
3. **ClickUp API v2 (`server/clickup.ts`, `https://api.clickup.com/api/v2`)**
   - Per-member PAT isolation (`resolveToken(caller)`, SHA-256 cache key, 10s timeout).
   - Inbound webhooks: HMAC-SHA256 (`timingSafeEqual`) on raw bytes; Superadmin-only register/delete.

## Deployment & CI Surface
- **Railway (`railway.json`, `Dockerfile`):** Node 22 Alpine multi-stage (`dist/` + `dist/server.cjs`), non-root `node`, `numReplicas: 1`, healthcheck `/api/health`.
- **GitHub Actions (`.github/workflows/readiness.yml`):** `test:e2e`, `test:ui`, `test`, `test:rules` (Java 21 + Firestore emulator), `lint`, `lint:static`, `typecheck:strict`, `npm audit --omit=dev --audit-level=high`, `build`, `tests/smoke-production.ts`.
