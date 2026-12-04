# zenFlow as authoritative source of truth over ClickUp

When an inbound HMAC-verified ClickUp webhook reports a status, assignee, or due-date divergence from zenFlow, zenFlow pushes its own state back to ClickUp so ClickUp cannot overwrite the board. Inbound webhooks update zenFlow state only for tracked time (`time_spent` / `time_tracked`). Outbound description updates use SHA-256 hash checks so manual PM edits in ClickUp stay intact and zenFlow appends a conflict comment.

## Considered options

- Full bidirectional last-write-wins sync lets PMs edit status and assignees directly in ClickUp, but it bypasses zenFlow's discipline guards, WIP and capacity visibility, Content Document link requirement for **Sent** work, and RBAC boundaries.
- One-way push with no webhooks is simpler, but it loses ClickUp time-tracking sync into zenFlow **Billable Hours** and allows silent board drift.

## Consequences

- zenFlow stays the single source of truth for workload, deadlines, and stage transitions, while teams can still track time and add notes in ClickUp without losing data.
- Outbound syncs use per-member ClickUp PATs. Tasks without a connected PAT on the acting or assigned **Member** stay accurate in zenFlow and reconcile on the next manual sync.
