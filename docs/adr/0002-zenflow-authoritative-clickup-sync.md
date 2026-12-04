# ZenFlow as Authoritative Source of Truth Over ClickUp

When an inbound HMAC-verified ClickUp webhook reports a status, assignee, or due-date divergence from zenFlow, zenFlow pushes its own state back to ClickUp rather than letting ClickUp overwrite the board. Inbound webhooks only mutate zenFlow state for tracked time (`time_spent` / `time_tracked`), and outbound description updates use SHA-256 hash checks so manual PM edits in ClickUp are preserved via conflict comments instead of overwritten.

## Considered Options

- **Full bidirectional last-write-wins sync:** Lets PMs edit status and assignees directly in ClickUp, but bypasses zenFlow's discipline guards, WIP/capacity visibility, Content Document link requirement for **Sent** work, and RBAC boundaries.
- **One-way push (no webhooks):** Simpler, but loses ClickUp time-tracking sync into zenFlow **Billable Hours** and allows silent board drift.

## Consequences

- zenFlow remains the single source of truth for workload, deadlines, and stage transitions, while teams can still track time and add notes in ClickUp without losing data.
- Outbound syncs rely on per-member ClickUp PATs; tasks without a connected PAT on the acting or assigned **Member** stay accurate in zenFlow and reconcile on the next manual sync.
