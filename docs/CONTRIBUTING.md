# Contributing to zenFlow

## Prerequisites

- **Node.js:** `>= 22.0.0` (see `package.json` `engines.node`)
- **Java 21** (optional, required only for `npm run test:rules` with the Firebase Firestore emulator)
- **Playwright Chromium** (for `npm run test:ui` and `npm run test:e2e`): `npx playwright install chromium`

## Local Setup

```bash
npm ci
cp .env.example .env
npm run dev
```

## Available Scripts

<!-- AUTO-GENERATED:start scripts (source: package.json) -->
| Command | Script | Purpose |
| --- | --- | --- |
| `npm run dev` | `node --env-file-if-exists=.env --import tsx server.ts` | Start Express + Vite dev server with hot reload |
| `npm run build` | `vite build && esbuild server.ts --bundle --platform=node --format=cjs --packages=external --sourcemap --outfile=dist/server.cjs` | Build production client (`dist/`) and server (`dist/server.cjs`) bundles |
| `npm start` | `node --env-file-if-exists=.env dist/server.cjs` | Run compiled production server |
| `npm run preview` | `vite preview` | Preview Vite client build locally |
| `npm run clean` | `rm -rf dist server.js` | Remove compiled build artifacts |
| `npm run lint` | `tsc --noEmit` | Run TypeScript type check |
| `npm run lint:static` | `node scripts/lint-static.mjs` | Enforce repo static rules (no empty `catch`, no `transition-all`, no positive `tabIndex`, no security-boundary `any`, explicit time formatting) |
| `npm run typecheck:strict` | `tsc --noEmit --noUnusedLocals --noUnusedParameters` | Strict unused-locals and unused-parameters check |
| `npm test` | `node --import tsx --test tests/*.test.ts` | Run unit, domain, security, onboarding, and sync tests |
| `npm run test:ui` | `node scripts/run-ui-regressions.mjs` | Run Playwright UI regression suites against `tests/ui-preview.ts` |
| `npm run test:e2e` | `node --import tsx tests/e2e-browser.ts` | Run full Playwright browser interaction and audit E2E suite |
| `npm run test:rules` | `firebase emulators:exec --only firestore --project demo-zenflow "node --import tsx tests/firestore.emulator.ts"` | Verify `firestore.rules` default-deny enforcement in the Firestore emulator |
<!-- AUTO-GENERATED:end scripts -->

## Environment Variables

<!-- AUTO-GENERATED:start env (source: .env.example) -->
| Variable | Required | Description | Example |
| --- | --- | --- | --- |
| `APP_URL` | No | Public URL where zenFlow is hosted | `https://zenflow.example.com` |
| `PORT` | No | HTTP listen port (default: `3000`) | `3000` |
| `NODE_ENV` | No | Runtime mode (`development` or `production`) | `production` |
| `FIREBASE_SERVICE_ACCOUNT_KEY` | Prod | Firebase Admin service account JSON string, base64-encoded JSON, or file path | `{"project_id":"..."}` |
| `ZENFLOW_DATA_DIR` | No | Persistent directory for local fallback store, audit log, and webhook registry (default: `./data`) | `/data` |
| `ZENFLOW_SECRETS_KEY` | Prod | AES-256-GCM master secret for encrypting ClickUp PATs and webhook secrets at rest | `<32+ char random secret>` |
| `ZENFLOW_REQUIRE_CLOUD` | No | Set to `1` in production to fail fast on boot if Firestore or `ZENFLOW_SECRETS_KEY` is missing | `1` |
| `ZENFLOW_SUPERADMIN_EMAIL` | No | Server-side Superadmin email override (default: `kiran.s@zensciences.com`) | `admin@zensciences.com` |
| `VITE_SUPERADMIN_EMAIL` | No | Client-side Superadmin email override matching `ZENFLOW_SUPERADMIN_EMAIL` | `admin@zensciences.com` |
<!-- AUTO-GENERATED:end env -->

## Code Style & Testing Standards

- Follow [AGENTS.md](../AGENTS.md) for architecture, strict TypeScript, accessibility (WCAG 2.2 AA), and security invariants.
- Domain vocabulary lives in [GLOSSARY.md](../GLOSSARY.md); architectural decisions live in [docs/adr/](adr/0001-single-replica-in-memory-workspace.md); codemaps live in [docs/CODEMAPS/](CODEMAPS/architecture.md).
- Keep pure domain rules in `src/domain/` and `src/utils/` with unit tests in `tests/`.
- Use conventional commit prefixes (`feat`, `fix`, `refactor`, `docs`, `test`, `chore`, `perf`, `ci`).

## PR Submission Checklist

- [ ] `npm run lint && npm run lint:static && npm run typecheck:strict` pass
- [ ] `npm test` passes (including regression tests for any security/domain change)
- [ ] `npm run test:ui` and `npm run test:e2e` pass for UI or interaction changes
- [ ] `npm run build && node --import tsx tests/smoke-production.ts` pass
- [ ] No hardcoded secrets, API keys, or service-account JSON committed
