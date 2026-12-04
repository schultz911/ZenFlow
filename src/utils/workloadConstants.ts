import { CognitiveLoad, Role, Task } from '../types';
import { getTaskAssigneeIds } from '../domain/taskTransitions';

export const COGNITIVE_LOAD_WEIGHTS: Record<CognitiveLoad, number> = {
  low: 1.0,
  medium: 1.5,
  high: 2.0,
};

export const IN_REVIEW_HOURLY_RATES: Record<CognitiveLoad, number> = {
  low: 0.1,
  medium: 0.15,
  high: 0.2,
};

export function getTaskAssigneeCount(task: Pick<Task, 'userId' | 'assigneeIds'>): number {
  return Math.max(1, getTaskAssigneeIds(task).length);
}

export function isTaskAssignedToUser(task: Pick<Task, 'userId' | 'assigneeIds'>, userId: string): boolean {
  return getTaskAssigneeIds(task).includes(userId);
}

export function groupTasksByAssignee(tasks: Task[]): Map<string, Task[]> {
  const groups = new Map<string, Task[]>();
  for (const task of tasks) {
    for (const id of getTaskAssigneeIds(task)) {
      const assigned = groups.get(id) ?? [];
      assigned.push(task);
      groups.set(id, assigned);
    }
  }
  return groups;
}

/** Returns role-tailored cognitive load naming. */
export function getCognitiveLoadLabel(load: CognitiveLoad, role: Role = 'content'): string {
  if (role === 'design') {
    switch (load) {
      case 'low':
        return 'Adaptive Design';
      case 'medium':
        return 'Conceptual Design';
      case 'high':
        return 'Identity Design';
      default:
        return 'Conceptual Design';
    }
  } else if (role === 'account_manager') {
    switch (load) {
      case 'low':
        return 'Client Coordination';
      case 'medium':
        return 'Project Scoping';
      case 'high':
        return 'Strategic Account Planning';
      default:
        return 'Project Scoping';
    }
  } else if (role === 'administrator') {
    switch (load) {
      case 'low':
        return 'Admin Tasks';
      case 'medium':
        return 'Operations Management';
      case 'high':
        return 'System Architecture';
      default:
        return 'Operations Management';
    }
  } else {
    switch (load) {
      case 'low':
        return 'Content Writing';
      case 'medium':
        return 'Creative Concept';
      case 'high':
        return 'Strategy and Planning';
      default:
        return 'Creative Concept';
    }
  }
}
