# zenFlow

Internal agency workload orchestration for ZenSciences, balancing creative capacity, shared campaign intake, and delivery tracking across Content, Design, and Accounts.

## Organization & Roles

**Cluster**:
A delivery unit led by a **Creative Director**, grouping **Specialists** and **Account Managers** who collaborate on shared client work.
_Avoid_: Pod, squad, department

**Member**:
A registered ZenSciences employee with an account in zenFlow, assigned to a **Discipline** or leadership role.
_Avoid_: User, employee, seat

**Discipline**:
A functional craft team — Content, Design, or Accounts — that determines which **Deliverables** a **Member** can own or execute.
_Avoid_: Team, role, track

**Creative Director**:
An administrator who leads a **Cluster**, owns its **Briefs**, balances capacity across its **Boards**, and provisions its **Members**.
_Avoid_: CD, cluster owner

**Business Lead**:
An executive administrator with workspace-wide authority across all **Clusters**, **Members**, and **Boards**.
_Avoid_: Operations lead, director

**Cluster Lead**:
An Accounts **Member** who assigns **Deliverables** from the **Pipeline** and provisions **Members** within their **Cluster**, without directly editing specialist **Boards**.
_Avoid_: Accounts director, delivery manager

**Team Lead**:
A Content or Design **Member** who coordinates **Deliverables** and **Boards** for peers within their **Cluster**.
_Avoid_: Pod lead, discipline manager

**Account Manager**:
An Accounts **Member** who creates **Briefs** in the **Pipeline** and tracks client delivery without editing specialist **Boards**.
_Avoid_: AM, client servicing, project manager

**Specialist**:
A Content or Design **Member** who executes assigned **Deliverables** and **Subtasks** on their own **Board** and logs **Billable Hours**.
_Avoid_: IC, contributor, assignee

**Superadmin**:
The primary workspace owner with exclusive authority over email changes, account merges, webhook registration, database credentials, and workspace purge.
_Avoid_: Root, owner

## Work Items & Lifecycle

**Brief**:
The shared campaign context — title, description, and brand guidelines — owned by a **Cluster** that links one or two discipline **Deliverables** created together in the **Pipeline**.
_Avoid_: Parent task, campaign ticket, master task

**Deliverable**:
A Content or Design work item created from a **Brief** or directly on a **Board**, tracked across **Pipeline**, To Do, In Progress, In Review, **Sent**, and Archived stages.
_Avoid_: Task, ticket, card

**Subtask**:
An independent work item delegated from a **Deliverable** or **Ongoing Work** onto a teammate's **Board**; it inherits initial context at creation but does not sync edits back to a **Brief**.
_Avoid_: Duplicated task, child task, copy

**Ongoing Work**:
Recurring client work on a **Board** with no deadline, **Cognitive Load**, or estimated hours, from which dated **Subtasks** can be spun off.
_Avoid_: Retainer, BAU, recurring task

**Pipeline**:
The shared intake queue of unassigned **Deliverables** waiting for leadership to assign them to a **Specialist** matching their **Discipline**.
_Avoid_: Backlog, intake, triage

**Board**:
A **Member**'s personal swimlane showing their active **Deliverables**, **Subtasks**, and **Ongoing Work** by stage.
_Avoid_: Swimlane, lane, queue

**Sent**:
The stage marking a **Deliverable** or **Subtask** as delivered for client review — requiring a Content Document link for Content work — before automatic archiving after seven days.
_Avoid_: Done, completed, closed

## Capacity & Metrics

**Cognitive Load**:
A qualitative complexity weight — Low, Medium, or High — assigned to a **Deliverable** or **Subtask** to surface mental strain alongside hour estimates.
_Avoid_: Effort, story points, t-shirt size

**Free Pool**:
The live roster of **Specialists** with fewer than three estimated hours assigned for the current working day across all **Boards**.
_Avoid_: Bench, available pool, idle list

**Utilization**:
The share of **Specialists** carrying at least three estimated working-day hours of assigned work.
_Avoid_: Occupancy, load rate

**Billable Hours**:
Tracked execution time accumulated while a **Deliverable** or **Subtask** is In Progress, adjusted manually when needed or synced from ClickUp.
_Avoid_: Logged time, actuals, time spent

**Efficiency**:
The ratio of estimated hours to **Billable Hours** across completed work that records both values.
_Avoid_: Velocity, productivity

**Snapshot**:
An immutable end-of-day record of workspace **Members** and **Deliverables** captured at 23:59 IST so historical analytics never drift.
_Avoid_: Backup, export, report
