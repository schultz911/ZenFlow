<!-- Generated: 2026-12-05 | Files scanned: 86 | Token estimate: ~640 -->
# Frontend Architecture

## Entry & Provider Hierarchy
```text
src/main.tsx
  -> ErrorBoundary (src/components/ErrorBoundary.tsx)
    -> DashboardProvider (src/context/DashboardContext.tsx, 1509 lines)
      -> ClickUpProvider (src/context/ClickUpContext.tsx, 412 lines)
        -> App (src/App.tsx, 1452 lines)
```

## Workspace Layout (`src/App.tsx`)
- `Header` (596) — brand, connection/sync badge, role scope, account menu, theme toggle
- `MarqueeRibbon` (195) — live workspace ticker & status summary
- `OverviewBar` (645) — `role="search"` (`type="search"`), cluster/discipline filters, `FreePoolContainer` (437), Analytics & Excel export triggers
- `OnboardingChecklist` (569) — 3-step ClickUp setup & Superadmin webhook onboarding
- `TeamPipeline` (894) — unassigned Content/Design brief cards with horizontal scroll & assignment
- `Swimlane` (1670) + `RetainerSwimlane` (378) + `swimlane/ColumnScrollArea` (56) — per-member Kanban columns (`todo`, `in_progress`, `in_review`, `done`, `retainer`)
- `TaskCard` (830) — top utility bar (billable timer, actions menu), client/project, title button, guarded external links (`isValidHttpUrl`), deadline/priority footer

## Modals & Forms
- **Tasks:** `TaskModal` (1465), `modals/DisciplineTaskModal` (1160), `DuplicateTaskModal` (801), `TaskAssignmentModal` (556), `BillableHoursModal` (347), `ContentLinkPromptModal` (186), `PipelineMovePromptModal` (250), `CrossUserDropModal` (176), `DeadlineDemandModal` (198), `DeleteTaskModal` (169), `WipLimitModal` (150)
- **Members & Admin:** `EditUserModal` (567), `AddMemberModal` (311), `DeleteUserModal` (276), `FirestoreModal` (970), `SuperadminPurgeModal` (103), `HoldToPurgeButton` (173), `SignInModal` (187)
- **Analytics & Help:** `AnalyticsModal` (1596), `WorkloadModal` (427), `ClickupMemberPicker` (380), `HelpModal` (45), `modals/KeyboardShortcutsModal` (106)
- **Shared Form/UI Primitives:** `forms/DisciplineSpecFields` (183), `forms/MemberRoleFields` (284), `ui/{DialogPanel,LinkListInput,CognitiveLoadSelector,PrioritySelector,DateQuickPresets,DiscardConfirmation,MetricBar,EfficiencyDetail}`

## State, Sync & Domain Layers
- `src/lib/api.ts` (89) — deduplicated `/api/auth/session` exchange, `apiFetch` injecting `x-zenflow-request: 1` & stripping identity headers
- `src/lib/syncClient.ts` (190) — SSE `EventSource('/api/events')` subscription + per-member `localStorage` offline mutation queue (`MAX_QUEUE_SIZE = 100`, 7d TTL)
- `src/lib/reconcile.ts` (31) — merges incoming SSE snapshots with pending offline mutations
- `src/lib/firebase.ts` (115) — lazy Firebase Web Auth (`signInWithPopup`, `onIdTokenChanged`)
- `src/domain/` — pure shared logic: `permissions.ts` (190), `taskTransitions.ts` (361), `analyticsDate.ts` (26)
- `src/utils/` — `workload.ts` (1099), `workloadConstants.ts` (84), `taskMetadata.ts` (59), `workspaceReport.ts` (44, XLSX export), `format.ts` (7), `search.ts` (11)
- `src/hooks/` — `useAnchoredPopover.ts` (186), `useDiscardGuard.ts` (33)
