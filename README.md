# zenFlow | Intelligent Workload Management System

[![Node Version](https://img.shields.io/badge/Node-%3E%3D22.0.0-339933?logo=node.js)](https://nodejs.org/)
[![React Version](https://img.shields.io/badge/React-19.0.1-61DAFB?logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8.2-3178C6?logo=typescript)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-4.1.14-06B6D4?logo=tailwindcss)](https://tailwindcss.com/)
[![Firebase](https://img.shields.io/badge/Firebase-Admin%20Firestore-FFCA28?logo=firebase)](https://firebase.google.com/)

**zenFlow** is a real-time workload management app for creative, content, and design teams. It tracks individual cognitive load, enforces Work-In-Progress (WIP) limits, supports cross-board task delegation, and stores workspace records and compliance audit logs in Google Cloud Firestore.

---

## 📑 Table of Contents

- [Core Capabilities](#-core-capabilities)
- [System Architecture](#-system-architecture)
- [Technology Stack](#-technology-stack)
- [Directory Structure](#-directory-structure)
- [Getting Started](#-getting-started)
  - [Prerequisites](#prerequisites)
  - [Installation](#installation)
  - [Environment Configuration](#environment-configuration)
  - [Running the Development Server](#running-the-development-server)
- [Available Scripts](#-available-scripts)
- [Security & Access Control](#-security--access-control)
- [Data Persistence & Storage Modes](#-data-persistence--storage-modes)
- [Testing & Quality Assurance](#-testing--quality-assurance)
- [Production Deployment](#-production-deployment)
- [Audit & Compliance Trail](#-audit--compliance-trail)

---

## ⚡ Core Capabilities

### 1. Cognitive Load & Workload Scoring

- **Dynamic Load Scoring**: Tasks are weighted by cognitive strain (`Low = 1`, `Medium = 1.5`, `High = 2`), dynamically calculating active workload pressure per team member.
- **WIP Limits & Demand Alarms**: Configurable Work-In-Progress thresholds flag overloaded members with immediate visual warnings and demand alerts before task assignments breach capacity.
- **Billable Hours & Cycle Metrics**: Active time accumulation while tasks reside in `in_progress`, alongside manual time adjustments, cycle tracking, and historical activity trails.

### 2. Multi-Stage Swimlane Lifecycle & Team Sections

ZenFlow structures workflows across dedicated disciplines:
- **Delivery Boards (Content & Design)**: Partitioned by delivery teams under designated Creative Directors with quick team switcher dropdowns and centralized `TeamPipeline` queues.
- **ClickUp Parent/Subtask Integration**: Creating a pipeline deliverable generates a canonical `ParentTask` (shared `Brief` and `Brand Guidelines Link`) linked to Content and/or Design subtasks, syncing clean Markdown descriptions to ClickUp with hash-based conflict protection.
- **Swimlane Stages**:
  - **Pipeline**: Backlog ideation space for uncommitted initiatives; deadlines remain optional.
  - **Retainer**: Ongoing, recurring client engagements without deadlines and with direct `+ Subtask` generation.
  - **To Do**: Prioritized queue ready for immediate execution.
  - **In Progress**: Active execution lane with live billable duration tracking.
  - **In Review**: Creative Director, Lead, and client review staging.
  - **Done & Archived**: Completed milestones with timestamped cycle analytics.

### 3. Floating Cross-Board Free Pool

- **Idle Capacity Detection**: A persistent glassmorphic floating pill continuously monitors members across Content and Design, identifying individuals with underutilized daily capacity (`< 3h/day` assigned).
- **Instant Allocation**: Filter available capacity by role (`All`, `Content`, `Design`) and instantly allocate tasks without leaving the active board view.

### 4. Roles, Leadership Hierarchy & Provisioning Permissions

- **Team Disciplines**: Supports `Accounts` (`account_manager`), `Content`, `Design`, plus an `Administrator` privilege toggle.
- **Special Roles / Designations**: Configurable designations for `Business Lead`, `Creative Director`, `Cluster Lead`, and `Team Lead`, with `Creative Director` and `Cluster Lead` assignments.
- **Strict Provisioning Access**: Member onboarding and role management permissions are restricted to `Superadmin`, `Administrator`, `Business Lead`, `Creative Director`, and `Cluster Lead` (scoped to their teams).

### 5. Parent-Linked Deliverables, Subtask Delegation & Cloud Firestore Storage

- **Parent Deliverables & Subtask Sync**: Pipeline deliverables store shared `Brief` and `Brand Guidelines` on a canonical `ParentTask` hydrated onto linked Content and Design subtasks (`parentTaskId`, `parentTaskTitle`, `isSubtask: true`), alongside universal cross-board subtask delegation.
- **Native Cloud Persistence**: Team accounts, tasks, parent deliverables, and audit logs save directly to Google Cloud Firestore (`users`, `tasks`, `parent_tasks`, and `compliance_audit_logs`).
- **Resilient Fallback**: Zero-crash startup resilience gracefully falls back to local storage when cloud credentials are pending configuration.

### 6. Resilient Real-Time Engine & Offline Capability

- **Server-Sent Events (SSE)**: Bounded output streaming (256 KiB backpressure limit) ensures low latency and memory safety under multi-client loads.
- **Optimistic UI with FIFO Replay**: Offline changes, reorders, and creations are applied instantly to local state and replayed sequentially upon network reconnection.

---

## 🏗 System Architecture

```mermaid
flowchart TD
    Client["ZenFlow Web App (React 19 + Tailwind v4 + Motion)"]
    SSE["SSE Connection (/api/events)"]
    AuthCookie["HttpOnly Strict Session Cookie"]

    subgraph Backend["Express & TypeScript Server (Node 22)"]
        SecMiddleware["Security & Auth Middleware (Google Token Verification)"]
        RBAC["Role-Based Access Control (Superadmin / CD / Member)"]
        Store["In-Memory App Store + Atomic Store Serializer"]
        SSEHub["Bounded SSE Event Broadcaster"]
        AuditEngine["Compliance Audit Log (NDJSON Tail Engine)"]
    end

    subgraph External["External Services"]
        GoogleAuth["Google Identity Platform (zen-flow-7173d)"]
        FirestoreAdmin["Google Cloud Firestore (Admin SDK)"]
        LocalStorage["Local Store (data/store.json & data/audit.ndjson)"]
    end

    Client -->|Google ID Token Exchange| SecMiddleware
    SecMiddleware -->|Verify Token| GoogleAuth
    SecMiddleware -->|Set Session Cookie| AuthCookie
    Client <-->|REST API Requests| SecMiddleware
    SecMiddleware --> RBAC --> Store
    Store --> SSEHub -->|Live Updates| SSE --> Client

    Store <-->|Primary Persistence| FirestoreAdmin
    Store <-->|Local Fallback Volume| LocalStorage
    AuditEngine -->|Append Log Entry| FirestoreAdmin
    AuditEngine -->|Local NDJSON Stream| LocalStorage
```

---

## 🛠 Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend Framework** | [React 19](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/) |
| **Build & Tooling** | [Vite 6](https://vitejs.dev/) + [esbuild](https://esbuild.github.io/) |
| **Styling & Animation** | [Tailwind CSS v4](https://tailwindcss.com/) + [Motion (Framer Motion v12)](https://motion.dev/) |
| **Icons & UI** | [Lucide React](https://lucide.dev/) |
| **Backend Server** | [Express 4](https://expressjs.com/) on [Node.js >= 22](https://nodejs.org/) (ES Modules & `tsx`) |
| **Database & Cloud Storage** | [Firebase Admin SDK](https://firebase.google.com/docs/admin/setup) + [@google-cloud/firestore](https://cloud.google.com/firestore) |
| **Authentication** | Google Identity Platform (`zen-flow-7173d`) via Firebase Auth + HttpOnly Session Cookies |
| **Testing** | Node.js Test Runner (`node --test`), `@firebase/rules-unit-testing`, Firebase Emulators |
| **Deployment** | Docker (Multi-stage build), Railway, Nixpacks, Procfile |

---

## 📂 Directory Structure

```text
ZenFlow/
├── .github/workflows/          # CI/CD workflows (Node 22 / Java 21)
├── data/                       # Local volume data (store.json, audit.ndjson, webhooks.json)
├── docs/
│   ├── READINESS.md            # Enterprise readiness & deployment verification guide
│   └── UI-REFINEMENT.md        # Shared UI components, hold control & responsive verification
├── public/                     # Static assets & favicons
├── server/
│   ├── resources.ts            # Audit tail reader & bounded SSE transport
│   ├── security.ts             # Auth middleware, cookie issuance & payload redaction
│   └── webhooks.ts             # ClickUp webhook registry persistence
├── src/
│   ├── components/             # Reusable UI components & modals (Swimlanes, TeamPipeline, modals/, ui/)
│   ├── context/                # DashboardContext (state management, offline queue)
│   ├── lib/                    # Firebase client initialization & session management
│   ├── utils/                  # Workload calculations (`workload.ts`) & task metadata folding (`taskMetadata.ts`)
│   ├── App.tsx                 # Main application layout & swimlane orchestrator
│   ├── index.css               # Design tokens & Tailwind theme definitions
│   ├── main.tsx                # React DOM entry point
│   └── types.ts                # TypeScript interfaces (User, Task, ParentTask, AuditLogEntry)
├── tests/
│   ├── analytics.test.ts       # Utilization, efficiency & delivery unit tests
│   ├── benchmark-audit.ts      # Synthetic benchmark for asynchronous audit log reading
│   ├── client-session.test.ts  # Client session migration & token race tests
│   ├── firestore.emulator.ts   # Firestore Security Rules unit test suite
│   ├── fixtures.ts             # Mock server, store & identity fixtures
│   ├── hold-to-confirm.test.ts # Deterministic 5-second hold controller tests
│   ├── resources.test.ts       # SSE backpressure & audit tail unit tests
│   ├── security.test.ts        # Comprehensive RBAC & security verification tests
│   ├── shared-pipelines.test.ts# Shared pipelines, ParentTask, ClickUp sync & migration tests
│   ├── smoke-production.ts     # Compiled server artifact production smoke test
│   ├── ui-preview.ts           # Isolated Vite preview server for interactive DOM checks
│   └── ui-preview/             # Synthetic UI fixtures & browser interaction checks
├── Dockerfile                  # Multi-stage container definition
├── firestore.rules             # Server-owned Firestore security rules
├── package.json                # Project dependencies and script declarations
├── server.ts                   # Central Express application and Firestore persistence
└── vite.config.ts              # Vite frontend configuration
```

---

## 🚀 Getting Started

### Prerequisites

- **Node.js**: `v22.0.0` or higher
- **npm**: `v10.0.0` or higher
- **Java**: JRE 21+ *(optional, required only for running local Firestore Emulator tests)*
- **Google Cloud / Firebase Project**: Dedicated Firebase project for Firestore storage (Google Identity uses `zen-flow-7173d`)

### Installation

1. **Clone the repository**:

   ```sh
   git clone https://github.com/schultz911/ZenFlow.git
   cd ZenFlow
   ```

2. **Install dependencies**:

   ```sh
   npm ci
   ```

### Environment Configuration

Create a `.env` file in the project root:

```sh
cp .env.example .env
```

<!-- AUTO-GENERATED:ENV -->
| Variable | Required | Description | Default / Example |
| :--- | :--- | :--- | :--- |
| `APP_URL` | No | Public URL where the app is hosted | `http://localhost:3000` |
| `PORT` | No | HTTP server port (`server.ts`) | `3000` |
| `NODE_ENV` | No | Runtime mode (`development` or `production`) | `production` |
| `FIREBASE_SERVICE_ACCOUNT_KEY` | No | Firebase Admin JSON string, base64 string, or path to `serviceAccountKey.json` | None |
| `ZENFLOW_DATA_DIR` | No | Persistent directory for `store.json`, `audit.ndjson`, and webhook registry | `./data` |
| `ZENFLOW_SECRETS_KEY` | No | AES-256-GCM key for encrypting stored ClickUp PATs at rest | None |
| `ZENFLOW_SUPERADMIN_EMAIL` | No | Server-side superadmin email override | `kiran.s@zensciences.com` |
| `VITE_SUPERADMIN_EMAIL` | No | Client-side superadmin email override | `kiran.s@zensciences.com` |
<!-- /AUTO-GENERATED:ENV -->

### Running the Development Server

Start the full-stack server (serves the Vite frontend and the Express backend concurrently):

```sh
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000) in your browser.

---

## 📜 Available Scripts

<!-- AUTO-GENERATED:SCRIPTS -->
| Command | Action |
| :--- | :--- |
| `npm run dev` | Runs `node --env-file-if-exists=.env --import tsx server.ts` (development server with Vite middleware). |
| `npm run build` | Runs `vite build && esbuild server.ts --bundle --platform=node --format=cjs --packages=external --sourcemap --outfile=dist/server.cjs`. |
| `npm run start` | Runs `node --env-file-if-exists=.env dist/server.cjs`. |
| `npm run preview` | Runs `vite preview`. |
| `npm run clean` | Runs `rm -rf dist server.js`. |
| `npm run lint` | Runs `tsc --noEmit`. |
| `npm test` | Runs `node --import tsx --test tests/*.test.ts`. |
| `npm run test:rules` | Runs `firebase emulators:exec --only firestore --project demo-zenflow "node --import tsx tests/firestore.emulator.ts"`. |
| `npm run test:e2e` | Runs `node --import tsx tests/e2e-browser.ts` (Playwright browser suite). |
<!-- /AUTO-GENERATED:SCRIPTS -->

---

## 🔐 Security & Access Control

ZenFlow adopts a **Zero-Trust, Server-Owned** security posture:

```text
+--------------------------------------------------------------------------+
|                            RBAC Role Hierarchy                           |
+--------------------------------------------------------------------------+
|  Superadmin (kiran.s@zensciences.com)                                    |
|   ├── Full system administration, member provisioning & CD assignment   |
|   ├── Firebase credential management & database status inspection        |
|   └── SOC2 Compliance audit trail downloads & monitoring                 |
|                                                                          |
|  Creative Director (CD)                                                  |
|   ├── Board oversight for assigned team (Content / Design)               |
|   └── Task review, workload balancing & team member task management      |
|                                                                          |
|  Team Member                                                             |
|   ├── Universal cross-board subtask delegation to any peer               |
|   └── Personal task creation, status updates & billable adjustments      |
+--------------------------------------------------------------------------+
```

### Key Security Safeguards

1. **HttpOnly Cookie Sessions**: Verified Google ID tokens are exchanged for an `HttpOnly`, `SameSite=Strict` session cookie scoped strictly to `/api`. Tokens are never exposed in URLs or client-accessible web storage.
2. **CSRF & Same-Origin Mutation Protection**: All state-modifying requests require custom headers validated against the application origin.
3. **Firestore Security Rules**: Direct client reads and writes are denied unconditionally (`allow read, write: if false;`). Data is manipulated exclusively by the backend via the Firebase Admin SDK through IAM credentials.

---

## 💾 Data Persistence & Storage Modes

ZenFlow operates under two coordinated persistence tiers:

1. **Cloud Persistence (Primary)**:
   - Powered by Firebase Admin and `@google-cloud/firestore`.
   - Collections: `users`, `tasks`, `parent_tasks`, and `compliance_audit_logs`.
   - Active whenever `FIREBASE_SERVICE_ACCOUNT_KEY` is supplied in the environment or uploaded by Superadmin.
2. **Local Volume Fallback**:
   - Persisted as structured JSON in `data/store.json` and append-only NDJSON in `data/audit.ndjson`.
   - Guaranteed atomic writes using temporary swap files (`.tmp`) to eliminate corruption during sudden process restarts.

---

## 🧪 Testing & Quality Assurance

The test suite exercises real extracted handlers behind live authorization middleware without accessing production services:

```sh
# 1. Run all unit and security integration tests
npm test

# 2. Run Playwright browser end-to-end tests
npm run test:e2e

# 3. Run Firestore Security Rules emulator tests (requires Java 21)
npm run test:rules

# 4. Run static analysis and TypeScript checks
npm run lint
npx tsc --noEmit --noUnusedLocals --noUnusedParameters

# 5. Run the synthetic audit tail performance benchmark
node --expose-gc --import tsx tests/benchmark-audit.ts
```

---

## 🚢 Production Deployment

### Docker Deployment

ZenFlow includes a multi-stage `Dockerfile` optimized for minimal attack surface and resource efficiency:

```sh
# Build the production container image
docker build -t zenflow:latest .

# Run container with persistent local storage and environment credentials
docker run -d \
  -p 3000:3000 \
  -e PORT=3000 \
  -e NODE_ENV=production \
  -e FIREBASE_SERVICE_ACCOUNT_KEY="<SERVICE_ACCOUNT_KEY_JSON>" \
  -v zenflow_data:/app/data \
  --name zenflow zenflow:latest
```

### Cloud Platforms (Railway / Nixpacks / Cloud Run)

ZenFlow provides pre-configured [`railway.json`](railway.json), [`nixpacks.toml`](nixpacks.toml), and [`Procfile`](Procfile) manifests for deployment. Ensure the following steps are performed:

1. Provide `FIREBASE_SERVICE_ACCOUNT_KEY` in platform environment variables.
2. Mount a persistent volume to `/app/data` (or specify `ZENFLOW_DATA_DIR`).
3. Deploy frontend and backend together.
4. Deploy Firestore security rules via `npx firebase deploy --only firestore:rules --project <YOUR_STORAGE_PROJECT>`.
5. Access the **Connections & Compliance** modal as Superadmin to register the ClickUp HMAC webhook.

For a detailed deployment runbook, refer to [`docs/READINESS.md`](docs/READINESS.md).

---

## 📜 Audit & Compliance Trail

All critical system actions (task creations, edits, status transitions, user updates, credential modifications, and webhook deliveries) are recorded to an append-only compliance log:

- **Streaming NDJSON**: Stored in `data/audit.ndjson` and mirrored to Firestore `compliance_audit_logs`.
- **Tail-Optimized Reads**: Backend reverse-reads recent log entries in 64 KiB blocks, providing fast initial log hydration without loading multi-megabyte audit histories into memory.
- **Exportable Compliance Logs**: Superadmins can stream and download complete compliance records via `/api/audit/download`.

---

## 📄 License & Attribution

Designed and maintained for ZenSciences. All rights reserved.
