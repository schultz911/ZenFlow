# AGENTS.md — zenFlow Operating Guide

Repo rules for coding agents in zenFlow. Historical sweep logs (Sweeps 1–60) in [docs/changelog-sweeps.md](docs/changelog-sweeps.md).

## Architecture & Stack

- **Frontend:** React 19, Vite 6, Tailwind CSS 4 (`@tailwindcss/vite`), `lucide-react`, `motion/react`, TypeScript 5.8.
- **Backend:** Express 4 (`server.ts`, `server/`), Cloud Firestore (`firebase-admin`) + local disk fallback (`server/store.ts`), SSE sync, two-way ClickUp integration (`server/clickup.ts`).
- **Design System & Product Truth:** Follow [DESIGN.md](DESIGN.md) ("Swiss Agency Traffic Ledger"), [PRODUCT.md](PRODUCT.md), [GLOSSARY.md](GLOSSARY.md), [AUDIT.md](AUDIT.md) (waived items).

## Engineering Standards

- **Strict TypeScript:** Avoid `any` (`: any`, `as any`) on API, security, storage boundaries; use `unknown` + narrow guards or explicit DTO interfaces.
- **Immutability & Purity:** Immutable state updates; domain rules in `src/domain/` and `src/utils/` stay pure + unit-tested.
- **Error Handling:** No empty `catch {}` blocks; handle/log failures explicitly, show actionable recovery in UI.
- **Accessibility & UI:** WCAG 2.2 Level AA: native `<button>`/`<a>`, visible `2px solid var(--focus)` rings, ≥ `24×24px` desktop / `44×44px` touch targets, `overscroll-behavior: contain` on overlay scrollers, logical RTL (`start-*`/`end-*`/`ps-*`/`pe-*`), semantic tokens (`src/index.css`), `Intl.DateTimeFormat` / `Intl.PluralRules` (`src/utils/format.ts`).

## Security Invariants

- Non-GET `/api/firestore/*` mutations require Superadmin (`server/security.ts`).
- Cookie mutations require same-origin header (`x-zenflow-request: 1`); never trust client identity headers.
- ClickUp webhooks require signature verification; public member payloads use strict allowlists.
- Never hardcode secrets, API keys, or service-account JSON.

## Verification Commands

Run targeted checks before finish:

- `npm run lint` — TypeScript check (`tsc --noEmit`)
- `npm run typecheck:strict` — unused-locals/parameters check
- `npm test` — unit, domain, security, sync tests (`tests/*.test.ts`)
- `npm run test:ui` — Playwright UI regression suite (`tests/ui-preview.ts`)
- `npm run build` — prod Vite client + esbuild server bundle
