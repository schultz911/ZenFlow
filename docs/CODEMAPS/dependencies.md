<!-- Generated: 2026-12-05 | Files scanned: 86 | Token estimate: ~480 -->
# Dependencies & External Integrations

## Runtime Dependencies (`package.json`, Node >= 22)
- **Server:** `express` (^4.21.2), `compression` (^1.8.1), `firebase-admin` (^14.3.0)
- **Client:** `react` (^19.0.1), `react-dom` (^19.0.1), `firebase` (^12.18.0), `motion` (^12.23.24), `lucide-react` (^0.546.0), `write-excel-file` (^4.1.1)
- **Override:** `@grpc/grpc-js` (>=1.14.5)

## Build, Lint & Test Tooling (DevDependencies)
- **Build:** `vite` (^6.2.3), `@tailwindcss/vite` (^4.1.14), `tailwindcss` (^4.1.14), `esbuild` (^0.25.0), `typescript` (~5.8.2), `tsx` (^4.21.0)
- **Testing:** Node native test runner (`node --import tsx --test`), `playwright` (^1.62.1), `firebase-tools` (^15.34.1), `@firebase/rules-unit-testing` (^5.0.2), `@google-cloud/firestore` (^9.1.0)

## External Services & Boundaries
1. **Firebase Auth (`src/lib/firebase.ts`, `server/firebaseAuth.ts`)**
   - Client uses Google OAuth popup (`firebase-applet-config.json` public web config).
   - Server verifies ID tokens via `firebase-admin/auth`, requiring `email_verified: true` and `sign_in_provider: 'google.com'`.
2. **Cloud Firestore (`server/store.ts`, `firestore.rules`)**
   - Admin SDK authenticated via `FIREBASE_SERVICE_ACCOUNT_KEY` / `GOOGLE_APPLICATION_CREDENTIALS` / `data/serviceAccountKey.json`.
   - Default-deny client security rules (`allow read, write: if false`).
3. **ClickUp API v2 (`server/clickup.ts`, `https://api.clickup.com/api/v2`)**
   - Per-member PAT isolation (`resolveToken(caller)`, SHA-256 cache keying, 10s request timeout).
   - Inbound webhooks verified via HMAC-SHA256 (`timingSafeEqual`) on raw request bytes; registration/deletion restricted to Superadmin.

## Deployment & CI Surface
- **Railway (`railway.json`, `Dockerfile`):** Node 22 Alpine multi-stage build (`dist/` + `dist/server.cjs`), non-root `node` user, `numReplicas: 1`, healthcheck `/api/health`.
- **GitHub Actions (`.github/workflows/readiness.yml`):** Runs `test:e2e`, `test:ui`, `test`, `test:rules` (Java 21 + Firestore emulator), `lint`, `lint:static`, `typecheck:strict`, `npm audit --omit=dev --audit-level=high`, `build`, and `tests/smoke-production.ts`.
