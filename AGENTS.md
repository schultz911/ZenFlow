# AGENTS.md — zenFlow Operating Guide

Concise repo-wide rules for coding agents working in zenFlow. Historical architectural sweep logs (Sweeps 1–60) are archived in [docs/changelog-sweeps.md](docs/changelog-sweeps.md).

## Architecture & Stack

- **Frontend:** React 19, Vite 6, Tailwind CSS 4 (`@tailwindcss/vite`), `lucide-react`, `motion/react`, TypeScript 5.8.
- **Backend:** Express 4 (`server.ts`, `server/`), Cloud Firestore (`firebase-admin`) with local disk fallback (`server/store.ts`), SSE real-time sync, and two-way ClickUp integration (`server/clickup.ts`).
- **Design System & Product Truth:** Follow [DESIGN.md](DESIGN.md) ("Swiss Agency Traffic Ledger"), [PRODUCT.md](PRODUCT.md), and [AUDIT.md](AUDIT.md) (waived audit items).

## Engineering Standards

- **Strict TypeScript:** Avoid `any` (`: any`, `as any`) on API, security, and storage boundaries; prefer `unknown` with narrow guards or explicit DTO interfaces.
- **Immutability & Purity:** Prefer immutable state updates; keep domain rules in `src/domain/` and `src/utils/` pure and unit-tested.
- **Error Handling:** Never leave empty `catch {}` blocks; handle or log failures explicitly and surface actionable recovery messages in UI.
- **Accessibility & UI:** Follow WCAG 2.2 Level AA — native `<button>`/`<a>`, visible `2px solid var(--focus)` rings, ≥ `24×24px` desktop / `44×44px` touch targets, `overscroll-behavior: contain` on overlay scrollers, logical RTL properties (`start-*`/`end-*`/`ps-*`/`pe-*`), semantic color tokens (`src/index.css`), and `Intl.DateTimeFormat` / `Intl.PluralRules` (`src/utils/format.ts`).

## Security Invariants

- All non-GET `/api/firestore/*` mutations strictly require Superadmin authorization (`server/security.ts`).
- Cookie mutations require the same-origin non-simple header (`x-zenflow-request: 1`); never trust client-supplied identity headers.
- ClickUp webhooks must pass signature verification; public member payloads must use strict field allowlists.
- Never hardcode secrets, API keys, or service-account JSON.

## Verification Commands

Run targeted checks before finishing any change:

- `npm run lint` — TypeScript check (`tsc --noEmit`)
- `npm run typecheck:strict` — strict unused-locals/parameters check
- `npm test` — unit, domain, security, and sync tests (`tests/*.test.ts`)
- `npm run test:ui` — Playwright UI regression suite against isolated `tests/ui-preview.ts`
- `npm run build` — production Vite client + esbuild server bundle
