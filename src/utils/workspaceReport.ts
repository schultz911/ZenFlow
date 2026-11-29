import writeXlsxFile, { type Row } from 'write-excel-file/browser';
import type { Task, User } from '../types';
import { formatBillableDetailed, getTaskAssigneeIds, getTaskBillableMs } from './workload';

const headers = [
  'Task ID', 'Title', 'Status', 'Cognitive Load', 'Assignee Name', 'Assignee Email',
  'Role', 'Due Date', 'Billable Hours', 'Billable Duration (Detailed)', 'Completed At', 'Created At',
];

export async function downloadWorkspaceWorkbook(tasks: Task[], users: Pick<User, 'id' | 'name' | 'email' | 'role'>[]) {
  const userMap = new Map(users.map(user => [user.id, user]));
  const now = new Date();

  const rows: Row[] = tasks.map(task => {
    const assignees = getTaskAssigneeIds(task).flatMap(id => {
      const user = userMap.get(id);
      return user ? [user] : [];
    });
    const billableMs = getTaskBillableMs(task, now.getTime());
    const completedAt = task.completedAt ? Date.parse(task.completedAt) : NaN;

    // Literal string cells preserve Unicode and formula-like titles without evaluating them.
    return [
      task.id,
      task.title || '',
      task.status.replace('_', ' '),
      task.cognitiveLoad || 'medium',
      assignees.map(user => user.name).join(', ') || 'Unassigned',
      assignees.map(user => user.email).filter(Boolean).join(', '),
      assignees[0]?.role || task.team || '',
      task.dueDate || 'None',
      { type: Number, value: billableMs / 3_600_000, format: '0.00' },
      formatBillableDetailed(billableMs),
      Number.isFinite(completedAt) ? new Date(completedAt).toISOString() : 'N/A',
      task.createdAt || '',
    ];
  });

  await writeXlsxFile([headers.map(value => ({ value, fontWeight: 'bold' })), ...rows], {
    sheet: 'Workspace Report',
    columns: [23, 40, 15, 17, 25, 32, 16, 14, 16, 28, 26, 26].map(width => ({ width })),
  }).toFile(`zenflow-workspace-${now.toISOString().slice(0, 10)}.xlsx`);
}
