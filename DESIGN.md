---
name: "zenFlow"
description: "Swiss Agency Traffic Ledger for real-time ZenSciences creative workload, capacity, and pipeline orchestration."
colors:
  cobalt-accent: "#1d4ed8"
  cobalt-deep: "#1e40af"
  cobalt-wash: "#eff4ff"
  emerald-capacity: "#059669"
  amber-caution: "#b45309"
  vermilion-alert: "#dc2626"
  crimson-hold: "#b91c1c"
  alabaster-canvas: "#f8f9fb"
  paper-white: "#ffffff"
  ledger-band: "#fbfcfd"
  slate-mist: "#f2f4f8"
  ink-obsidian: "#121418"
  slate-body: "#525d6e"
  slate-muted: "#576375"
  hairline-rule: "#dfe3ea"
  hairline-subtle: "#eceff4"
  field-border-light: "#7a8597"
  rule-hover: "#c5ccd8"
  brand-mark-bg: "#121418"
  brand-mark-border: "#262b36"
  dark-cobalt-accent: "#2563eb"
  dark-cobalt-hover: "#1d4ed8"
  dark-cobalt-focus: "#60a5fa"
  dark-cobalt-ink: "oklch(70.7% .165 254.624)"
  dark-cobalt-ink-strong: "oklch(80.9% .105 251.813)"
  dark-emerald-capacity: "#34d399"
  dark-amber-caution: "#fbbf24"
  dark-vermilion-alert: "#dc2626"
  emerald-indicator: "oklch(59.6% .145 163.225)"
  dark-emerald-indicator: "oklch(76.5% .177 163.223)"
  amber-indicator: "oklch(66.6% .179 58.318)"
  dark-amber-indicator: "oklch(82.8% .189 84.429)"
  vermilion-indicator: "oklch(57.7% .245 27.325)"
  dark-vermilion-indicator: "oklch(70.4% .191 22.216)"
  callout-info-dark: "#93c5fd"
  callout-warning-light: "#92400e"
  callout-warning-dark: "#fcd34d"
  callout-danger-dark: "#fca5a5"
  callout-success-light: "#065f46"
  callout-success-dark: "#6ee7b7"
  emerald-hover: "#047857"
  emerald-hover-dark: "#065f46"
  crimson-border: "#991b1b"
  crimson-hover: "#a71919"
  crimson-fill: "#7f1d1d"
  emerald-confirm: "#166534"
  dark-ink-canvas: "#0f1115"
  dark-ledger-surface: "#15181f"
  dark-ledger-band: "#191d26"
  dark-inset-subtle: "#11141a"
  dark-raised-menu: "#1c202a"
  dark-ink-primary: "#f1f4f9"
  dark-slate-secondary: "#98a2b3"
  dark-slate-muted: "#8b96aa"
  dark-hairline-rule: "#262b36"
  dark-hairline-subtle: "#1f242e"
  dark-field-border: "#64748b"
  dark-rule-hover: "#3a4254"
  dark-brand-mark-bg: "#1e2430"
  dark-brand-mark-border: "rgba(255, 255, 255, 0.1)"
typography:
  wordmark: {"fontFamily":"'Dancing Script', cursive, sans-serif","fontSize":"1.5rem","fontWeight":700,"lineHeight":1,"letterSpacing":"0em"}
  kpi-display: {"fontFamily":"'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif","fontSize":"1.5rem","fontWeight":700,"lineHeight":1.2,"letterSpacing":"-0.03em","fontFeature":"'tnum', 'cv02', 'cv03', 'cv04', 'cv11'"}
  headline: {"fontFamily":"'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif","fontSize":"1.125rem","fontWeight":700,"lineHeight":1.3,"letterSpacing":"-0.02em","fontFeature":"'cv02', 'cv03', 'cv04', 'cv11'"}
  title: {"fontFamily":"'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif","fontSize":"0.875rem","fontWeight":700,"lineHeight":1.4,"letterSpacing":"-0.015em","fontFeature":"'cv02', 'cv03', 'cv04', 'cv11'"}
  card-title: {"fontFamily":"'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif","fontSize":"0.8125rem","fontWeight":600,"lineHeight":1.375,"letterSpacing":"-0.005em","fontFeature":"'cv02', 'cv03', 'cv04', 'cv11'"}
  body: {"fontFamily":"'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif","fontSize":"0.75rem","fontWeight":500,"lineHeight":1.5,"letterSpacing":"0em","fontFeature":"'cv02', 'cv03', 'cv04', 'cv11'"}
  label: {"fontFamily":"'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif","fontSize":"0.6875rem","fontWeight":600,"lineHeight":1.4,"letterSpacing":"0.05em","fontFeature":"'tnum', 'cv02', 'cv03', 'cv04', 'cv11'"}
  mobile-input: {"fontFamily":"'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif","fontSize":"1rem","fontWeight":500,"lineHeight":1.5,"letterSpacing":"0em","fontFeature":"'cv02', 'cv03', 'cv04', 'cv11'"}
rounded:
  chip: "5px"
  badge: "6px"
  card: "7px"
  control: "7px"
  dock: "9px"
  panel: "10px"
  pill: "9999px"
spacing:
  2xs: "4px"
  xs: "6px"
  sm: "8px"
  md: "10px"
  base: "12px"
  lg: "16px"
  xl: "20px"
  2xl: "24px"
  3xl: "32px"
  control-height: "34px"
  header-height: "55px"
components:
  button-primary: {"backgroundColor":"{colors.cobalt-accent}","textColor":"{colors.paper-white}","typography":"{typography.body}","rounded":"{rounded.control}","padding":"6px 12px","height":"{spacing.control-height}"}
  button-primary-hover: {"backgroundColor":"{colors.cobalt-deep}","textColor":"{colors.paper-white}"}
  button-secondary: {"backgroundColor":"{colors.paper-white}","textColor":"{colors.ink-obsidian}","typography":"{typography.body}","rounded":"{rounded.control}","padding":"6px 12px","height":"{spacing.control-height}"}
  button-secondary-hover: {"backgroundColor":"{colors.slate-mist}","textColor":"{colors.ink-obsidian}"}
  button-danger-outline: {"backgroundColor":"transparent","textColor":"{colors.crimson-hold}","typography":"{typography.body}","rounded":"{rounded.control}","padding":"6px 12px","height":"{spacing.control-height}"}
  icon-button: {"backgroundColor":"transparent","textColor":"{colors.slate-body}","rounded":"{rounded.control}","width":"32px","height":"32px"}
  input-search: {"backgroundColor":"{colors.paper-white}","textColor":"{colors.ink-obsidian}","typography":"{typography.body}","rounded":"{rounded.control}","padding":"6px 36px 6px 36px","height":"32px"}
  ledger-alert-badge: {"backgroundColor":"{colors.vermilion-alert}","textColor":"{colors.paper-white}","typography":"{typography.label}","rounded":"{rounded.badge}","padding":"3px 9px"}
  task-card: {"backgroundColor":"{colors.paper-white}","textColor":"{colors.ink-obsidian}","typography":"{typography.card-title}","rounded":"{rounded.card}","padding":"10px"}
  ledger-frame: {"backgroundColor":"{colors.paper-white}","textColor":"{colors.ink-obsidian}","rounded":"{rounded.panel}"}
  nav-tab-active: {"backgroundColor":"transparent","textColor":"{colors.ink-obsidian}","typography":"{typography.card-title}","padding":"0 4px","height":"54px"}
  free-pool-row: {"backgroundColor":"{colors.paper-white}","textColor":"{colors.ink-obsidian}","typography":"{typography.body}","padding":"0 16px","height":"44px"}
  hold-confirm: {"backgroundColor":"{colors.crimson-hold}","textColor":"{colors.paper-white}","typography":"{typography.card-title}","rounded":"{rounded.control}","padding":"10px 16px","height":"44px"}
---

# Design System: zenFlow

<!-- impeccable:design-map -->
Name: zenFlow
Colors: primary: cobalt-accent #1d4ed8; secondary: emerald-capacity #059669; neutral: alabaster-canvas #f8f9fb; primary: cobalt-deep #1e40af; primary: cobalt-wash #eff4ff (additional light and dark tokens in frontmatter)
Fonts: Dancing Script (wordmark); Inter (kpi-display, headline, title, card-title, body, label)
Spacing: 2xs 4px, xs 6px, sm 8px, md 10px, base 12px, lg 16px, xl 20px, 2xl 24px, 3xl 32px, control-height 34px, header-height 55px
Radius: chip 5px, badge 6px, card 7px, control 7px, dock 9px, panel 10px, pill 9999px
North Star: "Swiss Agency Traffic Ledger"
Rules:
- The Vermilion Reserve Rule. Solid vermilion (`#dc2626`) is strictly reserved for WIP overload (`>=12 pts`), overdue alarms, high-load dots, and destructive actions—never for decorative tags, neutral banners, or standard CTAs.
- (+6 more)
Elevation:
- Surface Flat: none
- Floating Overlay — Light: 0 12px 32px rgba(18, 20, 24, 0.12), 0 2px 6px rgba(18, 20, 24, 0.06)
- Floating Overlay — Dark: 0 14px 36px rgba(0, 0, 0, 0.45), 0 2px 8px rgba(0, 0, 0, 0.3)
- Modal Dialog — Light: 0 24px 64px rgba(18, 20, 24, 0.18), 0 4px 12px rgba(18, 20, 24, 0.08)
- Modal Dialog — Dark: 0 24px 72px rgba(0, 0, 0, 0.65), 0 4px 16px rgba(0, 0, 0, 0.4)
Don't:
- Don't add ambient drop shadows (`shadow-sm`, `shadow-md`) to resting workspace surfaces, KPI frames, swimlanes, or task cards (The Zero Ghost-Card Rule).
- Don't add thick colored left or top side-stripes (`border-l-4`) onto rounded cards or ledger panels (The Clean Perimeter Rule).
- Don't wrap every piece of card metadata (client, project, cognitive load, brand link, deadline) in competing pastel pill badges; use quiet inline typography separated by muted interpuncts (`·`).
- Don't nest rounded bordered cards inside KPI cells, `TeamPipeline` rows, or swimlane column containers when a 1px hairline rule establishes the boundary.
- Don't use `Dancing Script` anywhere outside the `Flow` portion of the `zenFlow` brand wordmark.
- Don't ship hardcoded hex surfaces without matching `:root.dark` tokens or bypass the global `2px solid var(--focus)` keyboard focus ring.
Full: .impeccable/design-full.md (read a section when you need its detail)

## Components

- **Workspace.** Use the ruled ledger, compact Inter typography, tabular figures and 1px boundaries. Keep task borders, let long names and metadata wrap (`wrap-anywhere`), and keep static text selectable (`select-none` reserved for drag/gesture surfaces and the brand wordmark).
- **Color and theme.** Use semantic tokens in both themes (`--accent`, `--accent-ink`, `--danger-ink`, `--brand-mark-bg`, `--brand-mark-border`); avoid hardcoded accent hexes in components. Reserve vermilion for overload, overdue work, high load and destructive actions. Use indicator tokens for repeated status marks.
- **Navigation.** Provide Overview, Pipeline and Members jumps; focus the destination. Use logical inline placement (`start-0` / `end-0`, `ps-*` / `pe-*`) for menus and search controls so RTL mirrors cleanly without clipping. Keep search and cluster filters consistent across Pipeline and member lanes. Label unowned briefs “Cluster not set”.
- **Pipeline.** Show assigned and unassigned filters and a horizontal card strip. Page by visible cards; retain filter, scroll position and logical focus after assignment. Offer separate search and filter reset actions.
- **Task cards.** Show load, estimate and billable time, client and project, title, deadline, priority and applicable actions. Keep brief content and reference links in task details. Empty editable stages show “Add or drop”.
- **Task movement.** Offer direct stage changes in editable task menus, with the existing workflow safeguards. Offer Move earlier or Move later when adjacent tasks have equal deadline and completion priority. Return focus to the task and announce the result or failure.
- **Member lanes.** Show all members by default; Members with work respects the active filters. On phones, collapse empty lanes initially while honoring saved preferences, and expose one selected stage at a time.
- **Free Pool.** Integrate one expandable row into Overview. Show the under-3h cutoff and each member’s assigned hours; these figures describe assignments, not leave or availability. Reveal and focus a selected member even if a workspace filter hides them.
- **Assignment.** Organize the dialog as Member, Destination, Schedule and Review. List eligible members by assigned hours, then load; expose both values accessibly. Show projected hours after a deadline is chosen, retain overload acknowledgement and keep unassigned estimates in Pipeline.
- **Metrics and Analytics.** Define utilization as the share assigned at least 3h on the displayed day. Define efficiency as estimated hours divided by billable hours for completed work with both measures. Include explanatory help, actual values and accessible meter scales. Collapse exception lists independently and allow member names to wrap.
- **Briefs and forms.** Use New Brief and Create Brief; show Cluster and required-field prerequisites (`--danger-ink` asterisk). Validate on submit (disable submit only while busy) and retain drafts on failure; confirm before discarding edits with Keep editing focused first. Associate privilege controls and field errors with their labels; announce setup, assignment and save feedback via stable `role="status"` regions.
- **Responsive and accessible controls.** Provide visible `2px` `:focus-visible` keyboard focus. Desktop interactive controls meet at least `24×24px` (`min-h-6`/`min-w-6` or non-overlapping pseudo-element hit areas); on phones and coarse pointers, task-action, icon and menu targets are at least `44px` and phone inputs use `16px` text. Contain scroll inside all modal and popover scroll regions (`overscroll-behavior: contain`). Support keyboard and touch without relying on drag alone.
- **Motion.** Use brief transitions with shorter modal exits (`120ms`, `4px`) than enters (`160ms`, `6px`), `ResizeObserver`-measured collapsible swimlane height, per-lane `layoutId` drop indicators, and theme-switch transition suppression (`data-theme-switching`). Under reduced motion, retain color and opacity feedback, stop the marquee and spinner, use automatic scrolling, and show hold-to-purge progress without transforms.
- **Copy and formatting.** Use sentence case for action buttons and menu items, typographic ellipses (`…`), locale-aware `Intl.DateTimeFormat` timestamps, and `Intl.PluralRules` count formatting (`formatCount`).
- **Destructive confirmation.** The database purge requires a five-second hold or the alternative typed confirmation `PURGE`; communicate progress, cancellation and failure.
- **Feedback and recovery.** Explain actionable failures near their source and offer a suitable retry. Deferred Analytics and Database & Compliance dialogs show loading feedback; a load failure leaves the workspace usable and can be dismissed.
- **Help.** Place Help after Keyboard Shortcuts in the user menu and explain the main brief, assignment, capacity, task and analytics flows.
