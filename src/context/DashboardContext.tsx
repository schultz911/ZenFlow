import { apiFetch as fetch, clearApiSession, getApiMemberId, ClientRejectedError, UnregisteredMemberError } from '../lib/api';
import { reconcileSnapshot } from '../lib/reconcile';
import {
  enqueueMutation,
  loadMutationQueue,
  replayMutationQueue,
  subscribeRealtimeEvents,
} from '../lib/syncClient';
import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef, ReactNode } from 'react';
import {
  User,
  Task,
  ParentTask,
  Role,
  RoleFilter,
  CognitiveLoad,
  TaskStatus,
  RealtimeEvent,
  DragTaskInfo,
  TaskOrderUpdate,
  AuditLogEntry,
  TaskDisciplineMetadata,
  AccessRequest,
  AnalyticsSnapshot,
} from '../types';
import { ClickUpProvider, useClickUp, type ClickUpContextValue } from './ClickUpContext';

export { useClickUp, type ClickUpContextValue };

import { compareTasksByDeadline, getTaskAssigneeIds } from '../utils/workload';
import { signInWithGoogle, signOutFirebase, onFirebaseAuthStateChanged, getFirebaseAuth } from '../lib/firebase';
import {
  getSuperadminEmail,
  setSuperadminEmailOverride,
  isSuperadmin as isSuperadminMember,
  isAdminMember,
  isBusinessLead as isBusinessLeadMember,
  isCreativeDirector as isCreativeDirectorMember,
  isClusterLead as isClusterLeadMember,
  isTeamLead as isTeamLeadMember,
  isAccountsMember,
  canManageMembers as canManageMembersPolicy,
  canCreatePipelineTask as canCreatePipelinePolicy,
  canAssignTask as canAssignTaskPolicy,
  canManageUser as canManageUserPolicy,
  canEditUserBoard,
  canSwitchBoards as canSwitchBoardsPolicy,
} from '../domain/permissions';

if (import.meta.env.VITE_SUPERADMIN_EMAIL) {
  setSuperadminEmailOverride(import.meta.env.VITE_SUPERADMIN_EMAIL as string);
}
import {
  applyOptimisticTaskUpdate,
  applyOptimisticTaskReorder,
  computeStatusTransitionTimers,
  archiveExpiredDoneTasks,
  removeUserFromTaskList,
} from '../domain/taskTransitions';

export interface FirestoreStatus {
  connected: boolean;
  mode: 'admin' | 'local';
  projectId: string;
  databaseId: string;
  serviceAccountFound: boolean;
  totalUsers: number;
  totalTasks: number;
  lastError: string | null;
  lastSyncTime?: string;
}

export interface AccessRequestNotice {
  email: string;
  status: 'pending';
  deduplicated: boolean;
}

export interface AuthContextValue {
  currentUser: User | null;
  isAuthChecking: boolean;
  authError: string | null;
  setAuthError: (err: string | null) => void;
  accessRequestNotice: AccessRequestNotice | null;
  setAccessRequestNotice: (notice: AccessRequestNotice | null) => void;
  loginWithGoogle: () => Promise<User>;
  logout: () => void;
  isSuperadmin: boolean;
  isAdministrator: boolean;
  isBusinessLead: boolean;
  isCreativeDirector: boolean;
  isClusterLead: boolean;
  isTeamLead: boolean;
  isAccountManager: boolean;
  canManageMembers: boolean;
  canCreatePipelineTask: boolean;
  canAssignTask: boolean;
  canSwitchBoards: boolean;
  canManageUser: (targetUser: User) => boolean;
  canEditUserTasks: (targetUserId?: string) => boolean;
}

export interface WorkspaceContextValue {
  users: User[];
  tasks: Task[];
  accessRequests: AccessRequest[];
  dismissAccessRequest: (id: string) => Promise<void>;
  creativeDirectors: User[];
  clusterLeads: User[];
  syncStatus: 'connected' | 'connecting' | 'offline';
  isLoading: boolean;
  firestoreStatus: FirestoreStatus | null;
  refreshFirestoreStatus: () => Promise<void>;
  syncWithFirestore: () => Promise<{ success: boolean; message: string }>;
  purgeAllDatabaseData: () => Promise<{ success: boolean; message: string; deletedTaskCount?: number; deletedUserCount?: number }>;
  createUser: (data: {
    name: string;
    email: string;
    role?: Role;
    isAdministrator?: boolean;
    isBusinessLead?: boolean;
    isCreativeDirector?: boolean;
    isClusterLead?: boolean;
    isTeamLead?: boolean;
    isAccountManager?: boolean;
    isContentLead?: boolean;
    isArtDirector?: boolean;
    isContentSpecialist?: boolean;
    isBrandDesigner?: boolean;
    designation?: string;
    creativeDirectorId?: string;
    clusterLeadId?: string;
    clickupUserId?: string;
    clickupUsername?: string;
  }) => Promise<User>;
  updateUserProfile: (userId: string, updates: Partial<User>) => Promise<User>;
  remapUserTasks: (fromUserIdOrEmail: string, toUserId: string, deleteSourceUser?: boolean) => Promise<{ success: boolean; remappedCount: number; error?: string }>;
  deleteUser: (userId: string, returnActiveToPipeline: boolean, expectedDeletedTaskIds: string[]) => Promise<void>;
  fetchAuditLogs: (limit?: number) => Promise<AuditLogEntry[]>;
  fetchAnalyticsSnapshot: (start: string, end: string, signal: AbortSignal) => Promise<AnalyticsSnapshot | null>;
  downloadAuditLogs: () => void;
  createPipelineBundle: (data: {
    requestId?: string;
    owningClusterId: string;
    title: string;
    description?: string;
    brandGuidelines?: string;
    dueDate?: string;
    client?: string;
    project?: string;
    priority?: 'low' | 'medium' | 'high';
    disciplines: ('content' | 'design')[];
    disciplineSpecs?: Partial<Record<'content' | 'design', TaskDisciplineMetadata>>;
    clickupSpaceId?: string;
    clickupSpaceName?: string;
    clickupFolderId?: string;
    clickupFolderName?: string;
    clickupListId?: string;
    clickupListName?: string;
    clickupTaskType?: string;
    clickupTaskTypeId?: string;
    clickupTaskTypeFieldId?: string;
  }) => Promise<{ parentTask: ParentTask; tasks: Task[] }>;
  createTask: (data: {
    userId?: string;
    assigneeIds?: string[];
    team?: Role;
    title: string;
    description?: string;
    brandGuidelines?: string;
    dueDate?: string;
    startDate?: string;
    cognitiveLoad?: CognitiveLoad;
    status?: TaskStatus;
    client?: string;
    project?: string;
    estimatedHours?: number;
    priority?: 'low' | 'medium' | 'high';
    attachments?: string[];
    disciplineMetadata?: TaskDisciplineMetadata;
    clickupSpaceId?: string;
    clickupSpaceName?: string;
    clickupFolderId?: string;
    clickupFolderName?: string;
    clickupListId?: string;
    clickupListName?: string;
    clickupTaskType?: string;
    clickupTaskTypeId?: string;
    clickupTaskTypeFieldId?: string;
  }) => Promise<Task>;
  updateTask: (id: string, updates: Partial<Task>, expectedUpdatedAt?: string | null) => Promise<Task>;
  adjustBillableHours: (taskId: string, newDurationMs: number, reason: string | undefined, expectedUpdatedAt: string | null) => Promise<Task>;
  deleteTask: (id: string) => Promise<void>;
  removeAssigneeOrDeleteTask: (id: string, removeAssigneeId?: string) => Promise<void>;
  shareTaskWithUser: (taskId: string, targetUserId: string) => Promise<Task>;
  reassignTaskFromUser: (
    taskId: string,
    sourceUserId: string,
    targetUserId: string,
    newStatus?: TaskStatus,
    newDueDate?: string | null
  ) => Promise<Task>;
  moveTask: (
    taskId: string,
    targetUserId: string,
    newStatus: TaskStatus,
    newIndex?: number,
    newDueDate?: string | null,
    extraUpdates?: {
      startDate?: string;
      estimatedHours?: number;
      cognitiveLoad?: CognitiveLoad;
      contentDocLink?: string;
      sourceUserId?: string;
    }
  ) => Promise<void>;
  reorderTasks: (updates: Array<TaskOrderUpdate>) => Promise<void>;
  duplicateTaskToBoard: (params: {
    taskId: string;
    targetUserId: string;
    title?: string;
    targetStatus?: TaskStatus;
    targetDueDate?: string;
    targetCognitiveLoad?: CognitiveLoad;
    targetPriority?: 'low' | 'medium' | 'high';
    targetEstimatedHours?: number;
  }) => Promise<{ task: Task; warning?: string; message?: string }>;
}

export interface BoardUiContextValue {
  activeRoleTab: RoleFilter;
  setActiveRoleTab: (tab: RoleFilter) => void;
  activeBoardId: string;
  setActiveBoardId: (boardId: string) => void;
  darkMode: boolean;
  setDarkMode: (val: boolean | ((prev: boolean) => boolean)) => void;
  activeDragInfo: DragTaskInfo | null;
  setActiveDragInfo: (info: DragTaskInfo | null) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);
const WorkspaceContext = createContext<WorkspaceContextValue | undefined>(undefined);
const BoardUiContext = createContext<BoardUiContextValue | undefined>(undefined);

const USER_SESSION_KEY = 'team_dash_current_user_v1';
const THEME_KEY = 'team_dash_dark_mode_v1';

export const DashboardProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [users, setUsers] = useState<User[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const tasksRef = useRef<Task[]>(tasks);
  tasksRef.current = tasks;
  const usersRef = useRef<User[]>(users);
  usersRef.current = users;

  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const currentUserRef = useRef<User | null>(currentUser);
  currentUserRef.current = currentUser;

  const [activeDragInfo, setActiveDragInfo] = useState<DragTaskInfo | null>(null);
  const [activeRoleTab, setActiveRoleTab] = useState<RoleFilter>('all');
  const [activeBoardId, setActiveBoardId] = useState<string>('all');
  const [isAuthChecking, setIsAuthChecking] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [accessRequestNotice, setAccessRequestNotice] = useState<AccessRequestNotice | null>(null);
  const [accessRequests, setAccessRequests] = useState<AccessRequest[]>([]);
  const isManualLoginRef = useRef<boolean>(false);
  const [syncStatus, setSyncStatus] = useState<'connected' | 'connecting' | 'offline'>('connecting');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [firestoreStatus, setFirestoreStatus] = useState<FirestoreStatus | null>(null);

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      return saved !== null ? saved === 'true' : true;
    } catch {
      return true;
    }
  });

  // Derived permissions
  const isSuperadmin = isSuperadminMember(currentUser);
  const isAdministrator = isAdminMember(currentUser);
  const isBusinessLead = isBusinessLeadMember(currentUser);
  const isCreativeDirector = isCreativeDirectorMember(currentUser);
  const isClusterLead = isClusterLeadMember(currentUser);
  const isTeamLead = isTeamLeadMember(currentUser);
  const isAccountManager = isAccountsMember(currentUser);
  const canManageMembers = canManageMembersPolicy(currentUser);
  const canCreatePipelineTask = canCreatePipelinePolicy(currentUser);
  const canAssignTask = canAssignTaskPolicy(currentUser);
  const canSwitchBoards = canSwitchBoardsPolicy(currentUser);

  const canManageUser = useCallback(
    (targetUser: User) => canManageUserPolicy(currentUserRef.current, targetUser),
    [currentUser]
  );

  const canEditUserTasks = useCallback(
    (targetUserId?: string) => canEditUserBoard(currentUserRef.current, targetUserId, usersRef.current),
    [currentUser]
  );

  const creativeDirectors = useMemo(
    () =>
      users
        .filter(u => u.isCreativeDirector || isSuperadminMember(u))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [users]
  );

  const clusterLeads = useMemo(
    () => users.filter(u => u.isClusterLead).sort((a, b) => a.name.localeCompare(b.name)),
    [users]
  );

  useEffect(() => {
    if (!currentUser) {
      setActiveBoardId('all');
    } else if (isAdministrator || isBusinessLead) {
      setActiveBoardId('all');
    } else if (isCreativeDirector || isClusterLead) {
      setActiveBoardId(currentUser.id);
    } else if (currentUser.creativeDirectorId) {
      setActiveBoardId(currentUser.creativeDirectorId);
    } else {
      setActiveBoardId('all');
    }
  }, [currentUser?.id, isAdministrator, isBusinessLead, isCreativeDirector, isClusterLead]);

  useEffect(() => {
    if (activeRoleTab !== 'all' && activeRoleTab !== 'content' && activeRoleTab !== 'design') {
      setActiveRoleTab('all');
    }
  }, [activeRoleTab]);

  const refreshFirestoreStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/firestore/status');
      if (res.ok) setFirestoreStatus(await res.json());
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      document.documentElement.classList.toggle('dark', darkMode);
      document.body.classList.toggle('dark', darkMode);
      localStorage.setItem(THEME_KEY, String(darkMode));
    } catch {
      // ignore
    }
  }, [darkMode]);

  useEffect(() => {
    try {
      if (currentUser) localStorage.setItem(USER_SESSION_KEY, JSON.stringify(currentUser));
      else localStorage.removeItem(USER_SESSION_KEY);
    } catch {
      // ignore
    }
  }, [currentUser]);

  const fetchState = useCallback(async () => {
    try {
      const res = await fetch('/api/state');
      if (!res.ok) return;
      const data = await res.json();
      const idReassignments = new Map<string, string>();

      if (Array.isArray(data.users) && data.users.length > 0) {
        const rawTasks = Array.isArray(data.tasks) ? data.tasks : [];
        const byEmail = new Map<string, User[]>();
        for (const u of data.users) {
          if (!u?.id || !u?.email) continue;
          const em = u.email.toLowerCase().trim();
          const list = byEmail.get(em) || [];
          list.push(u);
          byEmail.set(em, list);
        }

        const dedupedUsers: User[] = [];
        for (const [em, list] of byEmail.entries()) {
          let primary = list.find(u => rawTasks.some((t: Task) => t.userId === u.id)) ||
            list.find(u => u.id !== 'user-superadmin-kiran') ||
            list[0];
          if (em === getSuperadminEmail()) primary = { ...primary, isCreativeDirector: true };
          dedupedUsers.push(primary);
          for (const dup of list) {
            if (dup.id !== primary.id) idReassignments.set(dup.id, primary.id);
          }
        }

        setUsers(reconcileSnapshot({ users: dedupedUsers, tasks: [] }, loadMutationQueue(), tasksRef.current).users);
        setCurrentUser(prev => {
          if (!prev) return null;
          const targetId = idReassignments.get(prev.id) || prev.id;
          return dedupedUsers.find(u => u.id === targetId || u.email.toLowerCase() === prev.email.toLowerCase()) || prev;
        });
      }

      if (Array.isArray(data.tasks)) {
        const mappedTasks: Task[] = [];
        for (const t of data.tasks as Task[]) {
          if (!t?.id) continue;
          const remapped = t.userId && idReassignments.has(t.userId)
            ? { ...t, userId: idReassignments.get(t.userId) }
            : t;
          mappedTasks.push(remapped);
        }
        archiveExpiredDoneTasks(mappedTasks);
        setTasks(reconcileSnapshot({ users: [], tasks: mappedTasks }, loadMutationQueue(), tasksRef.current).tasks);
      }
      setSyncStatus('connected');
    } catch (err) {
      console.warn('Backend /api/state not reachable yet, operating in local-resilient mode:', err);
      setSyncStatus('offline');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const isReplayingRef = useRef(false);
  const replayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (replayTimerRef.current !== null) clearTimeout(replayTimerRef.current);
    replayTimerRef.current = null;
  }, [currentUser?.id]);

  const runReplay = useCallback(async () => {
    const owner = getApiMemberId();
    if (!owner || isReplayingRef.current || replayTimerRef.current !== null) return;
    isReplayingRef.current = true;
    try {
      const result = await replayMutationQueue();
      if (result.retryAfterMs !== undefined && getApiMemberId() === owner && currentUserRef.current?.id === owner) {
        replayTimerRef.current = setTimeout(() => {
          replayTimerRef.current = null;
          if (getApiMemberId() === owner && navigator.onLine) void runReplay();
        }, result.retryAfterMs);
      }
      if (result.completed && result.hadItems) {
        await fetchState();
        await refreshFirestoreStatus();
        setSyncStatus('connected');
      }
    } finally {
      isReplayingRef.current = false;
    }
  }, [fetchState, refreshFirestoreStatus]);

  const fetchAccessRequests = useCallback(async () => {
    if (!canManageMembersPolicy(currentUserRef.current)) {
      setAccessRequests([]);
      return;
    }
    try {
      const res = await fetch('/api/access-requests');
      if (res.ok) {
        const data = await res.json();
        setAccessRequests(Array.isArray(data.requests) ? data.requests : []);
      }
    } catch {
      // Non-critical if offline
    }
  }, []);

  const dismissAccessRequest = useCallback(async (id: string) => {
    setAccessRequests(prev => prev.filter(r => r.id !== id));
    const res = await fetch(`/api/access-requests/${encodeURIComponent(id)}/dismiss`, {
      method: 'POST',
    });
    if (!res.ok) {
      await fetchAccessRequests();
      throw new Error('Failed to dismiss access request');
    }
  }, [fetchAccessRequests]);

  useEffect(() => {
    if (!currentUser) return;
    fetchState();
    refreshFirestoreStatus();
    fetchAccessRequests();
  }, [currentUser?.id, fetchState, refreshFirestoreStatus, fetchAccessRequests]);

  useEffect(() => {
    const handleOnline = () => {
      setSyncStatus('connecting');
      if (getApiMemberId()) runReplay();
    };
    const handleOffline = () => setSyncStatus('offline');
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    if (navigator.onLine && loadMutationQueue().length > 0) runReplay();
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [runReplay]);

  useEffect(() => {
    if (!currentUser) return;
    return subscribeRealtimeEvents({
      onStatusChange: setSyncStatus,
      onSnapshot: rawSnapshot => {
        const snapshot = reconcileSnapshot(rawSnapshot, loadMutationQueue(), tasksRef.current);
        setUsers(snapshot.users);
        setTasks(snapshot.tasks);
        setCurrentUser(previous => (previous ? snapshot.users.find(u => u.id === previous.id) || previous : null));
        runReplay();
      },
      onEvent: (event: RealtimeEvent) => {
        const { type, payload } = event;
        if (type === 'user_created') {
          const created = payload as User;
          setUsers(prev => {
            const map = new Map(prev.map(u => [u.id, u]));
            map.set(created.id, created);
            return Array.from(map.values());
          });
        } else if (type === 'user_updated') {
          const updated = payload as User;
          setUsers(prev => prev.map(u => (u.id === updated.id ? updated : u)));
          setCurrentUser(prev => (prev?.id === updated.id ? updated : prev));
        } else if (type === 'user_deleted') {
          const deletedUserId = (payload as { id: string }).id;
          setUsers(prev => prev.filter(u => u.id !== deletedUserId));
          setTasks(prev => removeUserFromTaskList(prev, deletedUserId).keptTasks);
          setCurrentUser(prev => (prev?.id === deletedUserId ? null : prev));
        } else if (type === 'task_created') {
          const createdTask = payload as Task;
          setTasks(prev => {
            const map = new Map<string, Task>();
            for (const t of prev) map.set(t.id, t);
            map.set(createdTask.id, createdTask);
            return Array.from(map.values());
          });
        } else if (type === 'task_updated') {
          const updatedTask = payload as Task;
          setTasks(prev => {
            const map = new Map(prev.map(t => [t.id, t]));
            map.set(updatedTask.id, updatedTask);
            return Array.from(map.values());
          });
        } else if (type === 'task_deleted') {
          const deletedId = (payload as { id: string }).id;
          setTasks(prev => prev.filter(t => t.id !== deletedId));
        } else if (type === 'tasks_reordered') {
          setTasks(prev => {
            const map = new Map(prev.map(t => [t.id, t]));
            for (const t of payload as Task[]) map.set(t.id, t);
            return Array.from(map.values());
          });
        } else if (type === 'sync_all') {
          const snapshot = payload as { users?: User[]; tasks?: Task[] };
          if (snapshot.users) setUsers(Array.from(new Map(snapshot.users.map(u => [u.id, u])).values()));
          if (snapshot.tasks) setTasks(Array.from(new Map(snapshot.tasks.map(t => [t.id, t])).values()));
          fetchAccessRequests();
        } else if (type === 'access_request_created' && canManageMembersPolicy(currentUserRef.current)) {
          const reqItem = payload as AccessRequest;
          if (reqItem?.id && reqItem.status === 'pending') {
            setAccessRequests(prev => [reqItem, ...prev.filter(r => r.id !== reqItem.id)]);
          }
        } else if (type === 'access_request_updated' && canManageMembersPolicy(currentUserRef.current)) {
          const reqItem = payload as AccessRequest;
          if (reqItem?.id) {
            setAccessRequests(prev =>
              reqItem.status === 'pending'
                ? [reqItem, ...prev.filter(r => r.id !== reqItem.id)]
                : prev.filter(r => r.id !== reqItem.id)
            );
          }
        }
      },
    });
  }, [runReplay, currentUser?.id, fetchAccessRequests]);

  const submitAccessRequestWithToken = useCallback(
    async (idToken: string, email: string, name?: string) => {
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail.endsWith('@zensciences.com')) {
        setAccessRequestNotice(null);
        return {
          allowed: false as const,
          error: `Access denied for ${cleanEmail}. Only @zensciences.com Google accounts can sign in or request access.`,
        };
      }
      try {
        const res = await window.fetch('/api/auth/request-access', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-zenflow-request': '1',
            Authorization: `Bearer ${idToken}`,
          },
          credentials: 'same-origin',
          body: JSON.stringify({ name: name || undefined }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok) {
          setAccessRequestNotice({
            email: cleanEmail,
            status: 'pending',
            deduplicated: Boolean(data.deduplicated),
          });
          return { allowed: true as const };
        }
        return {
          allowed: false as const,
          error: data.error || `Unable to submit access request (${res.status})`,
        };
      } catch (err: unknown) {
        return {
          allowed: false as const,
          error: (err instanceof Error ? (err instanceof Error ? err.message : String(err)) : undefined) || 'Unable to submit access request',
        };
      }
    },
    []
  );

  // Firebase Google Auth state subscription
  useEffect(() => {
    let isMounted = true;
    let authRevision = 0;

    const unsubPromise = onFirebaseAuthStateChanged(async fbUser => {
      const revision = ++authRevision;
      if (!isMounted) return;
      if (isManualLoginRef.current) {
        setIsAuthChecking(false);
        return;
      }

      if (!fbUser) {
        clearApiSession().catch(() => {});
        setUsers([]);
        setTasks([]);
        setAccessRequests([]);
        setIsLoading(false);
        setCurrentUser(null);
        try { localStorage.removeItem(USER_SESSION_KEY); } catch { /* Ignore unavailable localStorage */ }
        setIsAuthChecking(false);
        return;
      }

      const email = (fbUser.email || '').toLowerCase().trim();
      if (!email) {
        await signOutFirebase();
        setCurrentUser(null);
        try { localStorage.removeItem(USER_SESSION_KEY); } catch { /* Ignore unavailable localStorage */ }
        setAuthError('Google Account has no email address.');
        setIsAuthChecking(false);
        return;
      }

      let matched: User | undefined;
      let sessionError: string | null = null;
      let notRegistered = false;
      try {
        const res = await fetch('/api/auth/verify-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email }),
        });
        if (res.ok) matched = (await res.json()).user;
        else if (res.status === 403 || res.status === 404) notRegistered = true;
        else {
          const payload = await res.json().catch(() => ({}));
          sessionError = payload.error || `Authentication verification failed (${res.status})`;
        }
      } catch (e: unknown) {
        console.warn('[Auth] Server verify-email failed:', e);
        if (e instanceof UnregisteredMemberError) notRegistered = true;
        else sessionError = (e instanceof Error ? e.message : undefined) || 'Unable to verify Google session with server';
      }

      if (!isMounted || revision !== authRevision || isManualLoginRef.current) return;
      if (matched) {
        setAccessRequestNotice(null);
        setCurrentUser(matched);
        setAuthError(null);
      } else {
        let finalError = sessionError;
        if (notRegistered) {
          const idToken = await fbUser.getIdToken().catch(() => undefined);
          if (idToken) {
            const reqResult = await submitAccessRequestWithToken(idToken, email, fbUser.displayName || undefined);
            if (!reqResult.allowed) finalError = reqResult.error;
          } else {
            finalError = `Account not registered: ${email}. Only @zensciences.com accounts can request access.`;
          }
        }
        await signOutFirebase();
        setCurrentUser(null);
        try { localStorage.removeItem(USER_SESSION_KEY); } catch { /* Ignore unavailable localStorage */ }
        setAuthError(finalError);
      }
      setIsAuthChecking(false);
    });

    return () => {
      isMounted = false;
      unsubPromise.then(unsub => unsub?.()).catch(() => {});
    };
  }, [submitAccessRequestWithToken]);

  const loginWithGoogle = useCallback(async (): Promise<User> => {
    isManualLoginRef.current = true;
    try {
      setAuthError(null);
      setAccessRequestNotice(null);
      const googleUser = await signInWithGoogle();
      const cleanEmail = googleUser.email.trim().toLowerCase();
      const fbAuth = await getFirebaseAuth();
      const idToken = await fbAuth?.currentUser?.getIdToken().catch(() => undefined);
      let response: Response;
      try {
        response = await fetch('/api/auth/verify-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: cleanEmail }),
        });
      } catch (error) {
        if (!(error instanceof UnregisteredMemberError) || !idToken) throw error;
        const result = await submitAccessRequestWithToken(idToken, cleanEmail, googleUser.name);
        await signOutFirebase();
        if (!result.allowed) throw new Error(result.error);
        throw Object.assign(new Error('Access request submitted.'), { isAccessRequestSubmitted: true });
      }
      const existing: User | undefined = response.ok ? (await response.json()).user : undefined;
      if (!existing) {
        if ((response.status === 403 || response.status === 404) && idToken) {
          const reqResult = await submitAccessRequestWithToken(idToken, cleanEmail, googleUser.name);
          await signOutFirebase();
          if (reqResult.allowed) {
            throw Object.assign(
              new Error(`Access request submitted for ${cleanEmail}. Pending manager approval.`),
              { isAccessRequestSubmitted: true }
            );
          }
          setAuthError(reqResult.error);
          throw new Error(reqResult.error);
        }
        await signOutFirebase();
        const err = `Unable to verify session (${response.status}). Please try again.`;
        setAuthError(err);
        throw new Error(err);
      }
      setAccessRequestNotice(null);
      setCurrentUser(existing);
      setActiveRoleTab(existing.role === 'content' || existing.role === 'design' ? existing.role : 'all');
      return existing;
    } finally {
      isManualLoginRef.current = false;
    }
  }, [submitAccessRequestWithToken]);

  const logout = useCallback(() => {
    setCurrentUser(null);
    setUsers([]);
    setAccessRequests([]);
    setAccessRequestNotice(null);
    setTasks([]);
    clearApiSession().catch(() => {});
    try { localStorage.removeItem(USER_SESSION_KEY); } catch { /* Ignore unavailable localStorage */ }
    signOutFirebase().catch(() => {});
  }, []);

  const updateUserProfile = useCallback(async (userId: string, updates: Partial<User>): Promise<User> => {
    const res = await fetch(`/api/users/${userId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.prototype.hasOwnProperty.call(updates, 'role') && updates.role === undefined ? { ...updates, role: null } : updates),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || 'Failed to update user profile');
    }
    const data = await res.json();
    const updatedUser: User = data.user || data;
    if (data.merged && data.deletedUserId) {
      setUsers(prev => prev.filter(u => u.id !== data.deletedUserId).map(u => (u.id === updatedUser.id ? updatedUser : u)));
      setTasks(prev =>
        prev.map(t => {
          const assignees = getTaskAssigneeIds(t);
          if (!assignees.includes(data.deletedUserId) && t.userId !== data.deletedUserId) return t;
          const remapped = Array.from(new Set(assignees.map(uid => (uid === data.deletedUserId ? updatedUser.id : uid))));
          return { ...t, assigneeIds: remapped, userId: remapped[0] || updatedUser.id };
        })
      );
      if (currentUserRef.current?.id === data.deletedUserId) setCurrentUser(updatedUser);
    } else {
      setUsers(prev => prev.map(u => (u.id === userId ? updatedUser : u)));
      if (currentUserRef.current?.id === userId) setCurrentUser(updatedUser);
    }
    return updatedUser;
  }, []);

  const remapUserTasks = useCallback(
    async (
      fromUserIdOrEmail: string,
      toUserId: string,
      deleteSourceUser: boolean = false
    ): Promise<{ success: boolean; remappedCount: number; error?: string }> => {
      try {
        const isEmail = fromUserIdOrEmail.includes('@');
        const res = await fetch('/api/users/remap-tasks', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fromUserId: isEmail ? undefined : fromUserIdOrEmail,
            fromEmail: isEmail ? fromUserIdOrEmail : undefined,
            toUserId,
            deleteSourceUser,
          }),
        });
        const data = await res.json();
        if (!res.ok) return { success: false, remappedCount: 0, error: data.error || 'Failed to remap tasks' };

        const effectiveFromUser = usersRef.current.find(
          u => (!isEmail && u.id === fromUserIdOrEmail) || (isEmail && u.email.toLowerCase() === fromUserIdOrEmail.toLowerCase())
        );
        const effectiveFromId = effectiveFromUser?.id || fromUserIdOrEmail;

        const matchRefs = new Set(
          [effectiveFromId, isEmail ? fromUserIdOrEmail : ''].filter(Boolean).map(v => v.toLowerCase())
        );
        setTasks(prev =>
          prev.map(t => {
            const assignees = getTaskAssigneeIds(t);
            const matches =
              assignees.some(uid => matchRefs.has(uid.toLowerCase())) ||
              (t.userId ? matchRefs.has(t.userId.toLowerCase()) : false);
            if (!matches) return t;
            const remapped = Array.from(
              new Set(assignees.map(uid => (matchRefs.has(uid.toLowerCase()) ? toUserId : uid)))
            );
            const finalIds = remapped.length > 0 ? remapped : [toUserId];
            return { ...t, userId: finalIds[0], assigneeIds: finalIds };
          })
        );
        if (deleteSourceUser && data.deletedSourceUserId) {
          setUsers(prev => prev.filter(u => u.id !== data.deletedSourceUserId));
        }
        return { success: true, remappedCount: data.remappedCount || 0 };
      } catch (err: unknown) {
        return { success: false, remappedCount: 0, error: (err instanceof Error ? err.message : String(err)) || 'Network error remapping tasks' };
      }
    },
    []
  );

  const fetchAuditLogs = useCallback(async (limit: number = 50): Promise<AuditLogEntry[]> => {
    const res = await fetch(`/api/audit/logs?limit=${limit}`);
    if (res.status === 403) throw new Error('Your account does not have access to the audit log.');
    if (!res.ok) throw new Error('Audit history could not be loaded');
    return (await res.json()).logs || [];
  }, []);

  const fetchAnalyticsSnapshot = useCallback<WorkspaceContextValue['fetchAnalyticsSnapshot']>(async (start, end, signal) => {
    const res = await fetch(`/api/analytics/snapshots?start=${encodeURIComponent(start)}&end=${encodeURIComponent(end)}`, { signal });
    if (!res.ok) throw new Error('Historical analytics could not be loaded.');
    return (await res.json()).snapshot;
  }, []);

  const downloadAuditLogs = useCallback(() => {
    window.open('/api/audit/download', '_blank', 'noopener,noreferrer');
  }, []);

  // User & Task CRUD
  const createUser = useCallback(async (data: Parameters<WorkspaceContextValue['createUser']>[0]): Promise<User> => {
    const res = await fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || 'Failed to add team member');
    }
    const newUser: User = await res.json();
    setUsers(prev => [...prev.filter(u => u.id !== newUser.id), newUser]);
    return newUser;
  }, []);

  const deleteUser = useCallback(async (
    userId: string, returnActiveToPipeline: boolean, expectedDeletedTaskIds: string[],
  ): Promise<void> => {
    if (!navigator.onLine) throw new Error('You’re offline. Reconnect to delete this member.');
    try {
      const res = await fetch(`/api/users/${encodeURIComponent(userId)}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(20_000),
        body: JSON.stringify({ returnActiveToPipeline, expectedDeletedTaskIds }),
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok) throw new ClientRejectedError(result.error || 'Could not confirm member deletion.', res.status);
      const updated = new Map<string, Task>((result.updatedTasks || []).map((task: Task) => [task.id, task]));
      const deleted = new Set<string>(result.deletedTaskIds || []);
      setUsers(prev => prev.filter(user => user.id !== userId));
      setTasks(prev => prev.filter(task => !deleted.has(task.id)).map(task => updated.get(task.id) ?? task));
      setCurrentUser(prev => prev?.id === userId ? null : prev);
    } catch (error) {
      void fetchState();
      if (error instanceof ClientRejectedError) throw error;
      throw new Error('Could not confirm member deletion. Check the workspace before trying again.');
    }
  }, [fetchState]);

  const createPipelineBundle = useCallback<WorkspaceContextValue['createPipelineBundle']>(async data => {
    const res = await fetch('/api/tasks/pipeline-bundle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(payload.error || 'Failed to create pipeline task');

    const createdTasks: Task[] = Array.isArray(payload.tasks) ? payload.tasks : [];
    setTasks(prev => {
      const map = new Map(prev.map(t => [t.id, t]));
      for (const ct of createdTasks) map.set(ct.id, ct);
      return Array.from(map.values());
    });
    return { parentTask: payload.parentTask, tasks: createdTasks };
  }, []);

  const createTask = useCallback<WorkspaceContextValue['createTask']>(async data => {
    const memberId = getApiMemberId() || currentUserRef.current?.id;
    if (!memberId) throw new Error('Sign in to create a task');
    const taskId = `task-${memberId}-${crypto.randomUUID()}`;
    const now = new Date();
    const nowIso = now.toISOString();
    const status: TaskStatus = data.status || 'todo';
    const isOngoing = status === 'retainer';
    const finalDueDate = status === 'pipeline' || isOngoing ? undefined : data.dueDate;
    const finalCognitiveLoad = isOngoing ? undefined : (data.cognitiveLoad || 'medium');
    const finalEstimatedHours = isOngoing ? undefined : data.estimatedHours;
    const finalPriority = isOngoing ? undefined : data.priority;
    const payload = {
      ...data,
      id: taskId,
      dueDate: finalDueDate,
      cognitiveLoad: finalCognitiveLoad,
      estimatedHours: finalEstimatedHours,
      priority: finalPriority,
    };
    const timers = computeStatusTransitionTimers({ status: 'pipeline', inProgressDurationMs: 0 }, status, now);

    const existing = tasksRef.current.filter(
      t => (data.userId ? getTaskAssigneeIds(t).includes(data.userId) : true) && t.status === status
    );
    const maxOrder = existing.reduce((max, t) => Math.max(max, t.order ?? 0), -1);

    const assigneeIds = Array.isArray(data.assigneeIds)
      ? Array.from(new Set(data.assigneeIds.filter(Boolean)))
      : data.userId
      ? [data.userId]
      : [];

    const optimisticTask: Task = {
      id: taskId,
      userId: assigneeIds[0] || undefined,
      assigneeIds,
      team: data.team,
      title: data.title,
      description: data.description,
      brandGuidelines: data.brandGuidelines,
      dueDate: finalDueDate,
      startDate: status === 'pipeline' ? undefined : data.startDate || nowIso.slice(0, 10),
      cognitiveLoad: finalCognitiveLoad,
      status,
      order: maxOrder + 1,
      completedAt: timers.completedAt,
      inProgressStartedAt: timers.inProgressStartedAt,
      inProgressDurationMs: timers.inProgressDurationMs,
      client: data.client,
      project: data.project,
      estimatedHours: finalEstimatedHours,
      priority: finalPriority,
      attachments: data.attachments,
      disciplineMetadata: data.disciplineMetadata,
      clickupSpaceId: data.clickupSpaceId,
      clickupSpaceName: data.clickupSpaceName,
      clickupFolderId: data.clickupFolderId,
      clickupFolderName: data.clickupFolderName,
      clickupListId: data.clickupListId,
      clickupListName: data.clickupListName,
      clickupTaskType: data.clickupTaskType,
      clickupTaskTypeId: data.clickupTaskTypeId,
      clickupTaskTypeFieldId: data.clickupTaskTypeFieldId,
      createdAt: nowIso,
      updatedAt: nowIso,
      activityLog: [{ id: `act-${Date.now()}`, timestamp: nowIso, action: 'created', details: 'Task created' }],
    };

    setTasks(prev => [...prev, optimisticTask]);

    try {
      if (!navigator.onLine) throw new Error('Offline');
      const res = await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const createdTask: Task = await res.json();
        setTasks(prev => Array.from(new Map([...prev, createdTask].map(task => [task.id, task])).values()));
        return createdTask;
      }
      const errData = await res.json().catch(() => ({}));
      if (res.status >= 400 && res.status < 500) {
        setTasks(prev => prev.filter(t => t.id !== taskId));
        throw new ClientRejectedError(errData.error || `Server rejected request (${res.status})`, res.status);
      }
      throw new Error(`Server returned ${res.status}`);
    } catch (err) {
      if (err instanceof ClientRejectedError) {
        throw err;
      }
      enqueueMutation({ type: 'create_task', endpoint: '/api/tasks', method: 'POST', payload, optimisticTask });
      setSyncStatus('offline');
      return optimisticTask;
    }
  }, []);

  // Full edit forms keep their drafts open until the server confirms the version and save.
  const saveVersionedTask = useCallback(async (
    id: string, updates: Partial<Task> & { adjustmentReason?: string }, expectedUpdatedAt: string | null,
  ): Promise<Task> => {
    if (!navigator.onLine) throw new Error('You’re offline. Your draft is still here. Reconnect and try again.');
    let res: Response;
    try {
      res = await fetch(`/api/tasks/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(20_000),
        body: JSON.stringify({ ...updates, expectedUpdatedAt }),
      });
    } catch {
      void fetchState();
      throw new Error('Could not confirm the save. Your draft is still here. Check your connection and try again.');
    }
    if (!res.ok) {
      if (res.status === 404 || res.status === 409) void fetchState();
      if (res.status === 401) throw new ClientRejectedError('Your session expired. Copy your draft before signing in again.', res.status);
      if (res.status === 403) throw new ClientRejectedError('You no longer have permission to edit this task. Your draft is still here.', res.status);
      if (res.status === 404) throw new ClientRejectedError('This task is no longer available. Copy any changes you need from your draft.', res.status);
      if (res.status === 429) throw new ClientRejectedError('Too many requests. Wait a moment and try again. Your draft is still here.', res.status);
      const result = await res.json().catch(() => ({}));
      throw new ClientRejectedError(result.error || 'Could not save this task. Your draft is still here. Try again.', res.status);
    }
    const task: Task = await res.json();
    setTasks(prev => prev.map(item => item.id === id && (!item.updatedAt || item.updatedAt <= task.updatedAt) ? task : item));
    return task;
  }, [fetchState]);

  const updateTask = useCallback(async (
    id: string, updates: Partial<Task>, expectedUpdatedAt?: string | null,
  ): Promise<Task> => {
    if (expectedUpdatedAt !== undefined) return saveVersionedTask(id, updates, expectedUpdatedAt);
    let optimisticTask: Task | undefined;
    setTasks(prev => {
      const next = applyOptimisticTaskUpdate(prev, id, updates);
      optimisticTask = next.find(t => t.id === id);
      return next;
    });

    try {
      if (!navigator.onLine) throw new Error('Offline');
      const res = await fetch(`/api/tasks/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
      if (res.ok) {
        const serverTask: Task = await res.json();
        setTasks(prev => applyOptimisticTaskUpdate(prev, id, serverTask).map(t => (t.id === id ? serverTask : t)));
        return serverTask;
      }
      if (res.status >= 400 && res.status < 500) {
        const errData = await res.json().catch(() => ({}));
        throw new ClientRejectedError(errData.error || `Request failed (${res.status})`, res.status);
      }
      throw new Error(`Server returned ${res.status}`);
    } catch (err) {
      if (err instanceof ClientRejectedError) {
        void fetchState();
        throw err;
      }
      console.warn('Update task offline/failed, buffering in queue:', err);
      enqueueMutation({ type: 'update_task', endpoint: `/api/tasks/${id}`, method: 'PUT', payload: updates });
      setSyncStatus('offline');
    }
    return optimisticTask || (tasksRef.current.find(t => t.id === id) as Task);
  }, [fetchState, saveVersionedTask]);

  const adjustBillableHours = useCallback((
    taskId: string, newDurationMs: number, reason: string | undefined, expectedUpdatedAt: string | null,
  ): Promise<Task> => saveVersionedTask(taskId, {
    inProgressDurationMs: Math.max(0, Math.round(newDurationMs)),
    adjustmentReason: reason?.trim() || undefined,
  }, expectedUpdatedAt), [saveVersionedTask]);

  const deleteTask = useCallback(async (id: string): Promise<void> => {
    setTasks(prev => prev.filter(t => t.id !== id));
    try {
      if (!navigator.onLine) throw new Error('Offline');
      const res = await fetch(`/api/tasks/${id}`, { method: 'DELETE' });
      if (res.status >= 400 && res.status < 500) {
        const errData = await res.json().catch(() => ({}));
        throw new ClientRejectedError(errData.error || `Request failed (${res.status})`, res.status);
      }
      if (!res.ok) throw new Error(`Server returned ${res.status}`);
    } catch (err) {
      if (err instanceof ClientRejectedError) {
        void fetchState();
        throw err;
      }
      enqueueMutation({ type: 'delete_task', endpoint: `/api/tasks/${id}`, method: 'DELETE' });
      setSyncStatus('offline');
    }
  }, [fetchState]);

  const removeAssigneeOrDeleteTask = useCallback(
    async (id: string, removeAssigneeId?: string): Promise<void> => {
      if (removeAssigneeId) {
        const res = await fetch(`/api/tasks/${id}?removeAssigneeId=${encodeURIComponent(removeAssigneeId)}`, {
          method: 'DELETE',
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Could not remove the assignee');
        setTasks(prev => prev.map(t => t.id === id ? data.task : t));
        return;
      }
      await deleteTask(id);
    },
    [deleteTask]
  );

  const shareTaskWithUser = useCallback(
    async (taskId: string, targetUserId: string): Promise<Task> => {
      const task = tasksRef.current.find(t => t.id === taskId);
      if (!task) throw new Error('Task not found');
      const nextAssigneeIds = Array.from(new Set([...getTaskAssigneeIds(task), targetUserId]));
      return updateTask(taskId, { assigneeIds: nextAssigneeIds, userId: nextAssigneeIds[0] });
    },
    [updateTask]
  );

  const reassignTaskFromUser = useCallback(
    async (
      taskId: string,
      sourceUserId: string,
      targetUserId: string,
      newStatus?: TaskStatus,
      newDueDate?: string | null
    ): Promise<Task> => {
      const task = tasksRef.current.find(t => t.id === taskId);
      if (!task) throw new Error('Task not found');
      const replaced = getTaskAssigneeIds(task).filter(id => id !== sourceUserId);
      if (!replaced.includes(targetUserId)) replaced.push(targetUserId);
      return updateTask(taskId, {
        assigneeIds: replaced,
        userId: replaced[0],
        ...(newStatus ? { status: newStatus } : {}),
        ...(newDueDate !== undefined ? { dueDate: newDueDate || undefined } : {}),
      });
    },
    [updateTask]
  );

  const duplicateTaskToBoard = useCallback<WorkspaceContextValue['duplicateTaskToBoard']>(async params => {
    const res = await fetch(`/api/tasks/${params.taskId}/duplicate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        targetUserId: params.targetUserId,
        title: params.title,
        targetStatus: params.targetStatus,
        targetDueDate: params.targetDueDate,
        targetCognitiveLoad: params.targetCognitiveLoad,
        targetPriority: params.targetPriority,
        targetEstimatedHours: params.targetEstimatedHours,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to duplicate task as subtask to board');
    const newTask: Task = data.task;
    setTasks(prev => {
      const exists = prev.some(t => t.id === newTask.id);
      return exists ? prev.map(t => (t.id === newTask.id ? newTask : t)) : [...prev, newTask];
    });
    return { task: newTask, warning: data.warning, message: data.message };
  }, []);

  const reorderTasks = useCallback(async (updates: Array<TaskOrderUpdate>): Promise<void> => {
    setTasks(prev => applyOptimisticTaskReorder(prev, updates));
    try {
      if (!navigator.onLine) throw new Error('Offline');
      const res = await fetch('/api/tasks/reorder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ updates }),
      });
      if (res.status >= 400 && res.status < 500) {
        const errData = await res.json().catch(() => ({}));
        throw new ClientRejectedError(errData.error || `Request failed (${res.status})`, res.status);
      }
      if (!res.ok) throw new Error(`Server returned ${res.status}`);
    } catch (err) {
      if (err instanceof ClientRejectedError) {
        void fetchState();
        throw err;
      }
      enqueueMutation({ type: 'reorder_tasks', endpoint: '/api/tasks/reorder', method: 'POST', payload: { updates } });
      setSyncStatus('offline');
    }
  }, [fetchState]);

  const moveTask = useCallback<WorkspaceContextValue['moveTask']>(
    async (taskId, targetUserId, newStatus, newIndex, newDueDate, extraUpdates) => {
      const currentTasks = tasksRef.current;
      const task = currentTasks.find(t => t.id === taskId);
      if (!task) return;

      const existingAssignees = getTaskAssigneeIds(task);
      const isSameUser = existingAssignees.includes(targetUserId);
      const isSameStatus = task.status === newStatus;
      const isDueDateUnchanged =
        newDueDate === undefined && ((newStatus !== 'pipeline' && newStatus !== 'retainer') || !task.dueDate);
      if (isSameUser && isSameStatus && newIndex === undefined && isDueDateUnchanged && !extraUpdates) return;

      const resolvedDueDate =
        newStatus === 'pipeline' || newStatus === 'retainer'
          ? undefined
          : newDueDate !== undefined
          ? newDueDate || undefined
          : task.dueDate;

      let nextAssigneeIds: string[];
      if (newStatus === 'pipeline' && !task.userId && existingAssignees.length === 0) {
        nextAssigneeIds = [];
      } else if (task.status === 'pipeline' || existingAssignees.length <= 1) {
        nextAssigneeIds = [targetUserId];
      } else if (existingAssignees.includes(targetUserId)) {
        nextAssigneeIds = existingAssignees;
      } else {
        nextAssigneeIds = extraUpdates?.sourceUserId
          ? Array.from(new Set([...existingAssignees.filter(id => id !== extraUpdates.sourceUserId), targetUserId]))
          : [targetUserId];
      }
      const primaryUserId = nextAssigneeIds[0] || targetUserId;

      const targetUserTasksInStatus = currentTasks
        .filter(t => getTaskAssigneeIds(t).includes(targetUserId) && t.status === newStatus && t.id !== taskId)
        .sort((a, b) => compareTasksByDeadline(a, b, newStatus));

      const targetOrder =
        newIndex !== undefined
          ? Math.max(0, Math.min(newIndex, targetUserTasksInStatus.length))
          : targetUserTasksInStatus.length;

      const now = new Date();
      const nowIso = now.toISOString();
      const timers = computeStatusTransitionTimers(task, newStatus, now);
      const resolvedStartDate =
        newStatus === 'pipeline'
          ? undefined
          : extraUpdates?.startDate !== undefined
          ? extraUpdates.startDate
          : task.startDate || (task.status === 'pipeline' ? nowIso.slice(0, 10) : undefined);

      const movedTaskUpdated: Task = {
        ...task,
        userId: primaryUserId,
        assigneeIds: nextAssigneeIds,
        status: newStatus,
        dueDate: resolvedDueDate,
        startDate: resolvedStartDate,
        estimatedHours:
          newStatus === 'retainer'
            ? undefined
            : extraUpdates?.estimatedHours !== undefined
            ? extraUpdates.estimatedHours
            : task.estimatedHours,
        cognitiveLoad:
          newStatus === 'retainer'
            ? undefined
            : extraUpdates?.cognitiveLoad !== undefined
            ? extraUpdates.cognitiveLoad
            : task.cognitiveLoad ?? 'medium',
        priority: newStatus === 'retainer' ? undefined : task.priority,
        contentDocLink: extraUpdates?.contentDocLink !== undefined ? extraUpdates.contentDocLink : task.contentDocLink,
        order: targetOrder,
        ...timers,
        updatedAt: nowIso,
      };

      const reorderedTargetTasks = [...targetUserTasksInStatus];
      reorderedTargetTasks.splice(targetOrder, 0, movedTaskUpdated);

      const batchUpdates: TaskOrderUpdate[] = reorderedTargetTasks.map((t, index) => ({
        id: t.id,
        userId: t.id === taskId ? primaryUserId : t.userId,
        assigneeIds: t.id === taskId ? nextAssigneeIds : getTaskAssigneeIds(t),
        status: newStatus,
        order: index,
        dueDate: t.id === taskId ? resolvedDueDate ?? null : undefined,
        startDate: t.id === taskId ? resolvedStartDate : undefined,
        estimatedHours: t.id === taskId && extraUpdates?.estimatedHours !== undefined ? extraUpdates.estimatedHours : undefined,
        cognitiveLoad: t.id === taskId && extraUpdates?.cognitiveLoad !== undefined ? extraUpdates.cognitiveLoad : undefined,
        contentDocLink: t.id === taskId && extraUpdates?.contentDocLink !== undefined ? extraUpdates.contentDocLink : undefined,
      }));

      await reorderTasks(batchUpdates);
    },
    [reorderTasks]
  );

  const syncWithFirestore = useCallback(async () => {
    try {
      const res = await fetch('/api/firestore/sync', { method: 'POST' });
      if (res.status === 403) {
        return { success: false, message: 'Only the Superadmin can manually sync the workspace.' };
      }
      const data = await res.json();
      if (!res.ok) return { success: false, message: data.message || data.error || 'Could not sync the workspace with Firestore. Try again.' };
      await fetchState();
      await refreshFirestoreStatus();
      return data;
    } catch (err: unknown) {
      return { success: false, message: (err instanceof Error ? err.message : String(err)) || 'Sync failed' };
    }
  }, [fetchState, refreshFirestoreStatus]);

  const purgeAllDatabaseData = useCallback(async () => {
    const res = await fetch('/api/firestore/purge', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-zenflow-request': '1' },
      credentials: 'same-origin',
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || data.message || 'Database purge failed');
    await fetchState();
    await refreshFirestoreStatus();
    return data;
  }, [fetchState, refreshFirestoreStatus]);

  const authValue = useMemo<AuthContextValue>(
    () => ({
      currentUser,
      isAuthChecking,
      authError,
      setAuthError,
      accessRequestNotice,
      setAccessRequestNotice,
      loginWithGoogle,
      logout,
      isSuperadmin,
      isAdministrator,
      isBusinessLead,
      isCreativeDirector,
      isClusterLead,
      isTeamLead,
      isAccountManager,
      canManageMembers,
      canCreatePipelineTask,
      canAssignTask,
      canSwitchBoards,
      canManageUser,
      canEditUserTasks,
    }),
    [
      currentUser,
      isAuthChecking,
      authError,
      accessRequestNotice,
      loginWithGoogle,
      logout,
      isSuperadmin,
      isAdministrator,
      isBusinessLead,
      isCreativeDirector,
      isClusterLead,
      isTeamLead,
      isAccountManager,
      canManageMembers,
      canCreatePipelineTask,
      canAssignTask,
      canSwitchBoards,
      canManageUser,
      canEditUserTasks,
    ]
  );

  const workspaceValue = useMemo<WorkspaceContextValue>(
    () => ({
      users,
      tasks,
      accessRequests,
      dismissAccessRequest,
      creativeDirectors,
      clusterLeads,
      syncStatus,
      isLoading,
      firestoreStatus,
      refreshFirestoreStatus,
      syncWithFirestore,
      purgeAllDatabaseData,
      createUser,
      updateUserProfile,
      remapUserTasks,
      deleteUser,
      fetchAuditLogs,
      fetchAnalyticsSnapshot,
      downloadAuditLogs,
      createPipelineBundle,
      createTask,
      updateTask,
      adjustBillableHours,
      deleteTask,
      removeAssigneeOrDeleteTask,
      shareTaskWithUser,
      reassignTaskFromUser,
      moveTask,
      reorderTasks,
      duplicateTaskToBoard,
    }),
    [
      users,
      tasks,
      accessRequests,
      dismissAccessRequest,
      creativeDirectors,
      clusterLeads,
      syncStatus,
      isLoading,
      firestoreStatus,
      refreshFirestoreStatus,
      syncWithFirestore,
      purgeAllDatabaseData,
      createUser,
      updateUserProfile,
      remapUserTasks,
      deleteUser,
      fetchAuditLogs,
      fetchAnalyticsSnapshot,
      downloadAuditLogs,
      createPipelineBundle,
      createTask,
      updateTask,
      adjustBillableHours,
      deleteTask,
      removeAssigneeOrDeleteTask,
      shareTaskWithUser,
      reassignTaskFromUser,
      moveTask,
      reorderTasks,
      duplicateTaskToBoard,
    ]
  );

  const boardUiValue = useMemo<BoardUiContextValue>(
    () => ({
      activeRoleTab,
      setActiveRoleTab,
      activeBoardId,
      setActiveBoardId,
      darkMode,
      setDarkMode,
      activeDragInfo,
      setActiveDragInfo,
    }),
    [activeRoleTab, activeBoardId, darkMode, activeDragInfo]
  );

  return (
    <AuthContext.Provider value={authValue}>
      <WorkspaceContext.Provider value={workspaceValue}>
        <ClickUpProvider currentUser={currentUser} updateUserProfile={updateUserProfile} fetchState={fetchState}>
          <BoardUiContext.Provider value={boardUiValue}>{children}</BoardUiContext.Provider>
        </ClickUpProvider>
      </WorkspaceContext.Provider>
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within a DashboardProvider');
  return ctx;
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used within a DashboardProvider');
  return ctx;
}

export function useBoardUi(): BoardUiContextValue {
  const ctx = useContext(BoardUiContext);
  if (!ctx) throw new Error('useBoardUi must be used within a DashboardProvider');
  return ctx;
}
