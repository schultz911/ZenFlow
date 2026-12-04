import type { Firestore } from 'firebase-admin/firestore';
import type { AccessRequest, AnalyticsSnapshot, ParentTask, Task, User } from '../src/types';

export interface AppStore {
  users: User[];
  tasks: Task[];
  parentTasks: ParentTask[];
  accessRequests?: AccessRequest[];
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  category: 'task' | 'user' | 'security' | 'webhook' | 'system';
  action: string;
  actor?: {
    id?: string;
    name?: string;
    email?: string;
    ip?: string;
  };
  targetId: string;
  targetType: 'task' | 'user' | 'workspace' | 'webhook';
  details?: string;
  from?: unknown;
  to?: unknown;
  metadata?: Record<string, unknown>;
}

export interface PersistenceAdapter {
  init(): Promise<void>;
  loadInitialStore(): AppStore;
  scheduleSave(store: AppStore): void;
  flushSync(store: AppStore): boolean;
  syncFromRemote(current: AppStore): Promise<{ store: AppStore; deletedLegacyTasks: number } | null>;
  saveUser(user: User): Promise<void>;
  batchSaveUsers(users: User[]): Promise<void>;
  deleteUser(userId: string): Promise<void>;
  saveMemberDeletion(userId: string, updatedTasks: Task[], deletedTaskIds: string[]): Promise<void>;
  saveTask(task: Task): Promise<void>;
  batchSaveTasks(tasks: Task[]): Promise<void>;
  deleteTask(taskId: string): Promise<void>;
  batchDeleteTasks(taskIds: string[]): Promise<void>;
  savePipelineBundle(parent: ParentTask, tasks: Task[]): Promise<void>;
  saveParentTask(parentTask: ParentTask): Promise<void>;
  batchSaveParentTasks(parentTasks: ParentTask[]): Promise<void>;
  deleteParentTask(parentTaskId: string): Promise<void>;
  saveAccessRequest(accessRequest: AccessRequest): Promise<void>;
  purgeAllCollections(): Promise<void>;
  hasPendingPurge(): boolean;
  markPurgePending(): Promise<void>;
  clearPendingPurge(): Promise<void>;
  saveAnalyticsSnapshot(snapshot: AnalyticsSnapshot): Promise<void>;
  loadAnalyticsSnapshot(start: string, end: string): Promise<AnalyticsSnapshot | null>;
  loadRecentAuditLogs(limit: number): Promise<AuditLogEntry[]>;
  appendAuditEntry(entry: AuditLogEntry): Promise<void>;
  getAuditLogFilePath(): string | null;
  readAllAuditLogs(): AuditLogEntry[];
  getFirestoreStatus(): { connected: boolean; lastError: string | null; hasLocalKey: boolean };
  saveCredentials(serviceAccountJson: Record<string, unknown>): Promise<{ ok: boolean; error?: string }>;
  getWebhookDb(): Firestore | null;
}
