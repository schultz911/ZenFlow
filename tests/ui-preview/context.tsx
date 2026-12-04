import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { AccessRequest, ClickupMember, ClickupSpace, ClickupWebhookStatus, Task, User } from '../../src/types';
import { applyOptimisticTaskUpdate } from '../../src/domain/taskTransitions';
import { ClientRejectedError } from '../../src/lib/api';
import { compareTasksByDeadline, getTaskAssigneeIds } from '../../src/utils/workload';

const dayIso = (offsetDays: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const recentStartIso = (hoursAgo: number) => new Date(Date.now() - hoursAgo * 3600_000).toISOString();

export const fixtureUsers: User[] = [
  { id: 'cd-1', name: 'Kiran S', email: 'kiran.s@zensciences.com', role: 'content', avatarColor: 'from-blue-700 to-blue-800', isCreativeDirector: true, isAdministrator: true, createdAt: '2026-10-01T00:00:00Z' },
  { id: 'u-content', name: 'Ava Writer', email: 'ava@zensciences.com', role: 'content', avatarColor: 'from-emerald-700 to-emerald-800', creativeDirectorId: 'cd-1', createdAt: '2026-10-01T00:00:00Z' },
  { id: 'u-design', name: 'Mia Designer', email: 'mia@zensciences.com', role: 'design', avatarColor: 'from-slate-700 to-slate-800', creativeDirectorId: 'cd-1', createdAt: '2026-10-01T00:00:00Z' },
  { id: 'u-acct', name: 'Sam Account', email: 'sam@zensciences.com', role: 'account_manager', avatarColor: 'from-amber-600 to-amber-700', isAccountManager: true, creativeDirectorId: 'cd-1', createdAt: '2026-10-01T00:00:00Z' },
];

export const fixtureTasks: Task[] = [
  { id: 't-pipe-content', team: 'content', title: 'Q4 Brand Narrative (Content)', description: 'Shared Q4 campaign brief across content and design.', brandGuidelines: 'https://brand.example.com/guidelines', cognitiveLoad: 'medium', status: 'pipeline', order: 0, priority: 'high', client: 'Zen', project: 'Brand Refresh', estimatedHours: 6, parentTaskId: 'parent-1', parentTaskTitle: 'Q4 Brand Narrative', disciplineMetadata: { contentType: 'Article', contentSpecifications: '1200 words, executive tone', sourceContentReferences: ['https://example.com/brief'] }, createdAt: recentStartIso(48), updatedAt: recentStartIso(12) },
  { id: 't-pipe-design', team: 'design', title: 'Q4 Brand Narrative (Design)', description: 'Shared Q4 campaign brief across content and design.', brandGuidelines: 'https://brand.example.com/guidelines', cognitiveLoad: 'medium', status: 'pipeline', order: 1, priority: 'medium', client: 'Zen', project: 'Brand Refresh', estimatedHours: 8, parentTaskId: 'parent-1', parentTaskTitle: 'Q4 Brand Narrative', disciplineMetadata: { assetType: 'Carousel', designSpecifications: '6 slides 1080x1350', brandAssetsReferences: ['https://figma.com/file/demo'] }, createdAt: recentStartIso(48), updatedAt: recentStartIso(12) },
  { id: 't-kiran-1', userId: 'cd-1', assigneeIds: ['cd-1'], team: 'content', title: 'Executive Launch Deck Review', client: 'NovaPay', project: 'Series B', cognitiveLoad: 'medium', status: 'in_progress', order: 0, dueDate: dayIso(1), startDate: dayIso(-1), estimatedHours: 5, inProgressStartedAt: recentStartIso(1.5), inProgressDurationMs: 2 * 3600_000, createdAt: recentStartIso(30), updatedAt: recentStartIso(1) },
  { id: 't-kiran-2', userId: 'cd-1', assigneeIds: ['cd-1'], team: 'content', title: 'Partner Summit Script Outline', client: 'Apex Cloud', project: 'Keynote', cognitiveLoad: 'high', status: 'todo', order: 0, dueDate: dayIso(2), startDate: dayIso(0), estimatedHours: 6, createdAt: recentStartIso(24), updatedAt: recentStartIso(6) },
  { id: 't-kiran-3', userId: 'cd-1', assigneeIds: ['cd-1'], team: 'content', title: 'Q3 Case Study Editorial Sign-Off', client: 'VeloAI', project: 'Growth', cognitiveLoad: 'low', status: 'in_review', order: 0, dueDate: dayIso(3), startDate: dayIso(-2), estimatedHours: 3, inProgressDurationMs: 2.5 * 3600_000, createdAt: recentStartIso(50), updatedAt: recentStartIso(3) },
  { id: 't-active', userId: 'u-content', assigneeIds: ['u-content'], team: 'content', title: 'Homepage Narrative Rewrite', description: 'Refresh hero and CTA copy', client: 'NovaPay', project: 'Web Refresh', cognitiveLoad: 'high', status: 'in_progress', order: 0, dueDate: dayIso(-1), startDate: dayIso(-3), estimatedHours: 6, inProgressStartedAt: recentStartIso(1), inProgressDurationMs: 4 * 3600_000, createdAt: recentStartIso(72), updatedAt: recentStartIso(1) },
  { id: 't-ava-2', userId: 'u-content', assigneeIds: ['u-content'], team: 'content', title: 'Enterprise Security Whitepaper', client: 'Apex Cloud', project: 'Demand Gen', cognitiveLoad: 'high', status: 'in_progress', order: 1, dueDate: dayIso(0), startDate: dayIso(-2), estimatedHours: 8, inProgressStartedAt: recentStartIso(0.5), inProgressDurationMs: 5 * 3600_000, createdAt: recentStartIso(48), updatedAt: recentStartIso(1) },
  { id: 't-ava-3', userId: 'u-content', assigneeIds: ['u-content'], team: 'content', title: 'Product Architecture Blog Series', client: 'VeloAI', project: 'Launch', cognitiveLoad: 'high', status: 'todo', order: 0, dueDate: dayIso(1), startDate: dayIso(0), estimatedHours: 6, createdAt: recentStartIso(24), updatedAt: recentStartIso(2) },
  { id: 't-ava-4', userId: 'u-content', assigneeIds: ['u-content'], team: 'content', title: 'Analyst Briefing Messaging Pack', client: 'Zen', project: 'PR', cognitiveLoad: 'high', status: 'todo', order: 1, dueDate: dayIso(1), startDate: dayIso(0), estimatedHours: 5, createdAt: recentStartIso(20), updatedAt: recentStartIso(2) },
  { id: 't-ava-5', userId: 'u-content', assigneeIds: ['u-content'], team: 'content', title: 'Customer Onboarding Email Flow', client: 'NovaPay', project: 'Lifecycle', cognitiveLoad: 'high', status: 'in_progress', order: 2, dueDate: dayIso(1), startDate: dayIso(0), estimatedHours: 4, inProgressStartedAt: recentStartIso(0.5), inProgressDurationMs: 2 * 3600_000, createdAt: recentStartIso(18), updatedAt: recentStartIso(1) },
  { id: 't-completed-shared', userId: 'u-content', assigneeIds: ['u-content', 'cd-1'], team: 'content', title: 'Completed Editorial Brief', client: 'VeloAI', project: 'Launch', cognitiveLoad: 'medium', status: 'done', order: 0, estimatedHours: 10, inProgressDurationMs: 6 * 3600_000, createdAt: recentStartIso(72), updatedAt: recentStartIso(24), completedAt: recentStartIso(24) },
];

const PreviewContext = createContext<any>(null);

export const DashboardProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const isFreshOnboarding = new URLSearchParams(window.location.search).get('onboarding') === 'fresh';
  const params = new URLSearchParams(window.location.search);
  const largerFixture = params.get('fixture') === 'large';
  const stressFixture = params.get('fixture') === 'stress';
  const emptyFixture = params.get('fixture') === 'empty';
  const freePoolFixture = params.get('fixture') === 'free-pool-briefs';
  const correctionFixture = params.get('fixture') === 'audit-corrections';
  const [accessRequests, setAccessRequests] = useState<AccessRequest[]>(() => correctionFixture ? Array.from({ length: 8 }, (_, i) => ({
    id: `request-${i + 1}`,
    name: `Applicant ${i + 1}`,
    email: `applicant-${i + 1}@example.com`,
    status: 'pending',
    requestedAt: recentStartIso(1),
  })) : []);
  const [rejectNextBrief, setRejectNextBrief] = useState(params.get('brief') === 'fail-once');
  const [rejectNextAssignment, setRejectNextAssignment] = useState(params.get('assignment') === 'fail-once');
  const [pipelineMoveRejection, setPipelineMoveRejection] = useState(Number(params.get('pipelineMove')));
  const rejectQuickAdd = useRef(params.get('quickAdd') === 'fail-once');
  const rejectReschedule = useRef(params.get('reschedule') === 'fail-once');
  const rejectMove = useRef(params.get('move') === 'fail-once');
  const rejectDelete = useRef(params.get('delete') === 'fail-once');
  const rejectDismiss = useRef(params.get('dismiss') === 'fail-once');
  const [users, setUsers] = useState<User[]>(() => largerFixture ? [
    ...fixtureUsers,
    ...Array.from({ length: 12 }, (_, i): User => ({
      ...fixtureUsers[i % 2 + 1],
      id: `u-fixture-${i}`,
      name: `Campaign Team Member ${i} With a Long Display Name`,
      email: `fixture-${i}@example.com`,
    })),
  ] : params.get('scope') === 'clusters' ? [
    ...fixtureUsers,
    { ...fixtureUsers[0], id: 'cd-2', name: 'Other Director', email: 'other@zensciences.com' },
  ] : params.get('ownership') === 'long-name' ? fixtureUsers.map(user =>
    user.id === 'u-content' ? { ...user, name: 'Ava Alexandra Writer With an Unusually Long Display Name' } : user
  ) : fixtureUsers);
  const [tasks, setTasks] = useState<Task[]>(() => params.get('onboarding') === 'linked-other' ? fixtureTasks.map(task => task.id === 't-active' ? { ...task, clickupTaskId: 'foreign-task' } : task) : emptyFixture ? [] : stressFixture ? [
    ...fixtureTasks,
    ...Array.from({ length: 1000 }, (_, i): Task => ({
      ...fixtureTasks[0],
      id: `t-stress-${i}`,
      order: i + 2,
      title: i === 999 ? 'Révision کارهای‌نهایی 日本語 🎨' : `Brief ${i + 1}`,
    })),
  ] : freePoolFixture ? [
    ...fixtureTasks,
    ...Array.from({ length: 29 }, (_, i): Task => ({
      ...fixtureTasks[1],
      id: `t-free-pool-${i + 1}`,
      order: i + 2,
      title: `Design brief ${i + 1}`,
    })),
  ] : largerFixture ? [
    ...fixtureTasks,
    ...Array.from({ length: 10 }, (_, i): Task => ({
      ...fixtureTasks[i % 2],
      id: `t-fixture-${i}`,
      order: i + 2,
      title: `Campaign Brief ${i} With a Long Descriptive Title for the Pipeline Card`,
      client: 'International Campaign Client With a Long Name',
      project: 'A Long Project Name for a Multi-Discipline Campaign',
    })),
  ] : params.get('scope') === 'clusters' ? [
    ...fixtureTasks.map(task => task.id === 't-pipe-content' ? { ...task, owningClusterId: 'cd-1' } : task.id === 't-pipe-design' ? { ...task, owningClusterId: 'cd-2' } : task),
    { ...fixtureTasks[0], id: 't-pipe-unowned', title: 'Brief without cluster', order: 2 },
  ] : params.get('ownership') === 'long-name' ? fixtureTasks.map(task =>
    task.id === 't-pipe-content' ? { ...task, userId: 'u-content', assigneeIds: ['u-content'] } : task
  ) : correctionFixture ? fixtureTasks.map(task => {
    if (task.id === 't-kiran-3') return { ...task, inProgressDurationMs: 89000 };
    if (task.id === 't-kiran-2') return { ...task, inProgressDurationMs: 19000 };
    if (task.id === 't-kiran-1') return { ...task, inProgressDurationMs: 89000, inProgressStartedAt: recentStartIso(0) };
    return task;
  }) : fixtureTasks);
  const [activeRoleTab, setActiveRoleTab] = useState<'all' | 'content' | 'design'>('all');
  const [activeBoardId, setActiveBoardId] = useState<string>('all');
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    const theme = new URLSearchParams(window.location.search).get('theme');
    return theme === 'dark';
  });
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);
  const [activeDragInfo, setActiveDragInfo] = useState<any>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [accessRequestNotice, setAccessRequestNotice] = useState<{ email: string; deduplicated: boolean } | null>(null);
  const accessRequestAttempts = useRef(0);
  const authScenario = params.get('auth');
  const [isClickupConnected, setIsClickupConnected] = useState<boolean>(!isFreshOnboarding);
  const [clickupSpaces, setClickupSpaces] = useState<ClickupSpace[]>(
    isFreshOnboarding ? [] : [{ id: 'sp-1', name: 'ZenClient', private: false }, { id: 'sp-2', name: 'Growth Ops', private: false }]
  );
  const [selectedClickupSpaceId, setSelectedClickupSpaceIdState] = useState<string>(isFreshOnboarding ? '' : 'sp-1');
  const [clickupMembers, setClickupMembers] = useState<ClickupMember[]>([]);
  const [clickupWebhookStatus, setClickupWebhookStatus] = useState<ClickupWebhookStatus | null>(
    isFreshOnboarding ? null : { listening: true, registered: true, webhookId: 'wh-1', totalEventsCount: 0, endpointUrl: '/api/clickup/webhook' }
  );
  const specialistPreview = params.get('role') === 'specialist';
  const accountsPreview = params.get('role') === 'accounts';
  const leadPreview = !specialistPreview && !accountsPreview;
  const currentUser = users[accountsPreview ? 3 : specialistPreview ? 1 : 0];
  const yes = () => true;
  const noopAsync = useCallback(async () => ({}), []);

  const updateUserProfile = useCallback(async (id: string, u: any) => {
    let updated = fixtureUsers[0];
    setUsers(prev => prev.map(user => (user.id === id ? (updated = { ...user, ...u }) : user)));
    return updated;
  }, []);

  const loadClickupMembers = useCallback(async () => {
    const list: ClickupMember[] = [{ id: 'cu-1', username: 'Kiran S', email: 'kiran.s@zensciences.com' }];
    setClickupMembers(list);
    return list;
  }, []);

  const connectClickup = useCallback(async (apiKey: string) => {
    if (apiKey.trim() === 'invalid') {
      return { success: false, error: 'Invalid ClickUp API token', invalidToken: true };
    }
    setIsClickupConnected(true);
    setClickupSpaces([
      { id: 'sp-1', name: 'ZenClient', private: false },
      { id: 'sp-2', name: 'Growth Ops', private: false },
    ]);
    setSelectedClickupSpaceIdState(prev => prev || 'sp-1');
    setClickupMembers([{ id: 'cu-1', username: 'Kiran S', email: 'kiran.s@zensciences.com' }]);
    return { success: true };
  }, []);

  const disconnectClickup = useCallback(() => {
    setIsClickupConnected(false);
    setClickupSpaces([]);
    setSelectedClickupSpaceIdState('');
  }, []);

  const setSelectedClickupSpaceId = useCallback(async (spaceId: string, spaceName?: string) => {
    setSelectedClickupSpaceIdState(spaceId);
    setUsers(prev => prev.map((u, idx) => (idx === 0 ? { ...u, selectedClickupSpaceId: spaceId, selectedClickupSpaceName: spaceName } : u)));
  }, []);

  const failSyncOnce = useRef(params.get('sync') === 'fail-once');
  const syncUserTasksWithClickUp = useCallback(async () => {
    if (failSyncOnce.current) {
      failSyncOnce.current = false;
      return { success: false, syncedCount: 1, archivedCount: 0, message: 'Sent 1 of 2 tasks to ClickUp. 1 failed. Retry to finish syncing.' };
    }
    return { success: true, syncedCount: 2, archivedCount: 0, message: 'Sent 2 task(s) to ClickUp.' };
  }, []);

  const refreshClickupWebhookStatus = useCallback(async () => {
    setClickupWebhookStatus(prev => prev ?? { listening: true, registered: false, totalEventsCount: 0, endpointUrl: '/api/clickup/webhook' });
  }, []);

  const failHierarchyOnce = useRef(params.get('clickupErrors') === 'once');
  const failTypesOnce = useRef(params.get('clickupErrors') === 'once');
  const getFoldersAndListsForSpace = useCallback(async () => {
    if (failHierarchyOnce.current) { failHierarchyOnce.current = false; throw new Error('Fixture hierarchy failure'); }
    return { folders: [{ id: 'f-1', name: 'Campaigns', lists: [{ id: 'l-1', name: 'Q4 Launch' }] }], folderlessLists: [] };
  }, []);
  const fetchClickupCustomFields = useCallback(async () => {
    if (failTypesOnce.current) { failTypesOnce.current = false; throw new Error('Fixture type failure'); }
    return [{ id: 'opt-1', name: 'Campaign' }];
  }, []);

  const registerClickupWebhook = useCallback(async () => {
    setClickupWebhookStatus({ listening: true, registered: true, webhookId: 'wh-1', totalEventsCount: 0, endpointUrl: '/api/clickup/webhook' });
    return { success: true, message: 'ClickUp real-time webhook registered successfully!', webhookId: 'wh-1' };
  }, []);

  const value = {
    currentUser: authScenario ? null : currentUser,
    users,
    tasks,
    accessRequests,
    dismissAccessRequest: async (id: string) => {
      if (rejectDismiss.current) {
        rejectDismiss.current = false;
        throw new Error('Preview access dismissal rejected');
      }
      setAccessRequests(previous => previous.filter(request => request.id !== id));
    },
    creativeDirectors: params.get('scope') === 'clusters' ? users.filter(user => user.isCreativeDirector) : [fixtureUsers[0]],
    clusterLeads: [],
    activeRoleTab,
    setActiveRoleTab,
    activeBoardId,
    setActiveBoardId,
    darkMode,
    setDarkMode,
    syncStatus: 'connected' as const,
    isLoading: false,
    firestoreStatus: { connected: true, mode: 'admin' as const, projectId: 'zenflow-preview', databaseId: '(default)', serviceAccountFound: true, totalUsers: fixtureUsers.length, totalTasks: fixtureTasks.length, lastError: null },
    activeDragInfo,
    setActiveDragInfo,
    refreshFirestoreStatus: noopAsync,
    isAuthChecking: false,
    authError,
    setAuthError,
    accessRequestNotice,
    setAccessRequestNotice,
    syncWithFirestore: async () => ({ success: true, message: 'ok' }),
    purgeAllDatabaseData: async () => ({ success: true, message: 'ok', deletedTaskCount: 0, deletedUserCount: 0 }),
    loginWithGoogle: async () => {
      if (!authScenario) return currentUser;
      await new Promise(resolve => setTimeout(resolve, 500));
      if (authScenario === 'error') throw new Error('Google sign-in was interrupted. Try again.');
      setAccessRequestNotice({ email: 'sample@example.com', deduplicated: accessRequestAttempts.current++ > 0 });
      throw Object.assign(new Error('Access request submitted.'), { isAccessRequestSubmitted: true });
    },
    logout: () => {},
    createUser: async (d: any) => ({ ...d, id: `u-${Date.now()}`, avatarColor: 'from-blue-500 to-cyan-500', createdAt: new Date().toISOString() }),
    updateUserProfile,
    remapUserTasks: async () => ({ success: true, remappedCount: 0 }),
    deleteUser: noopAsync,
    isSuperadmin: leadPreview,
    isAdministrator: leadPreview,
    isBusinessLead: leadPreview,
    isCreativeDirector: leadPreview,
    isClusterLead: false,
    isTeamLead: leadPreview,
    isAccountManager: !specialistPreview,
    canManageMembers: leadPreview,
    canCreatePipelineTask: !specialistPreview,
    canAssignTask: leadPreview,
    canManageUser: yes,
    canEditUserTasks: () => !accountsPreview,
    canSwitchBoards: leadPreview,
    isZensciencesUser: true,
    isClickupConnected,
    clickupMembers,
    loadClickupMembers,
    clickupSpaces,
    selectedClickupSpaceId,
    spaceFoldersAndListsMap: { 'sp-1': { folders: [{ id: 'f-1', name: 'Campaigns', lists: [{ id: 'l-1', name: 'Q4 Launch' }] }], folderlessLists: [] } },
    getFoldersAndListsForSpace,
    connectClickup,
    disconnectClickup,
    setSelectedClickupSpaceId,
    createClickupSpace: async (name: string) => ({ id: 'sp-new', name, private: false }),
    createClickupList: async (name: string) => ({ id: 'l-new', name }),
    syncUserTasksWithClickUp,
    clickupCustomFieldOptions: [{ id: 'opt-1', name: 'Campaign' }],
    clickupTaskTypeFieldId: 'cf-1',
    isLoadingTaskTypes: false,
    fetchClickupCustomFields,
    clickupWebhookStatus,
    refreshClickupWebhookStatus,
    registerClickupWebhook,
    fetchAuditLogs: async () => [],
    fetchAnalyticsSnapshot: async (start: string, end: string) => {
      const date = '2026-01-09';
      return start <= date && date <= end
        ? { date, capturedAt: '2026-01-09T18:29:00Z', users: [fixtureUsers[0]], tasks: [] }
        : null;
    },
    downloadAuditLogs: () => {},
    createPipelineBundle: async (data: any) => {
      if (rejectNextBrief) {
        setRejectNextBrief(false);
        throw new Error('The server is temporarily unavailable.');
      }
      const pid = `parent-${Date.now()}`;
      const created: Task[] = data.disciplines.map((disc: 'content' | 'design', i: number) => ({
        id: `t-${Date.now()}-${disc}-${i}`,
        team: disc,
        owningClusterId: data.owningClusterId,
        title: data.disciplines.length > 1 ? `${data.title} (${disc === 'content' ? 'Content' : 'Design'})` : data.title,
        description: data.description,
        brandGuidelines: data.brandGuidelines,
        cognitiveLoad: 'medium' as const,
        status: 'pipeline' as const,
        order: i,
        priority: data.priority || 'medium',
        parentTaskId: pid,
        parentTaskTitle: data.title,
        disciplineMetadata: data.disciplineSpecs?.[disc],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }));
      setTasks(prev => [...prev, ...created]);
      return { parentTask: { id: pid, title: data.title }, tasks: created };
    },
    createTask: async (data: any) => {
      if (rejectQuickAdd.current) {
        rejectQuickAdd.current = false;
        throw new Error('Preview task creation rejected');
      }
      const status = data.status || 'todo';
      const isOngoing = status === 'retainer';
      const created: Task = {
        ...data,
        id: `t-${Date.now()}`,
        status,
        dueDate: status === 'pipeline' || isOngoing ? undefined : data.dueDate,
        cognitiveLoad: isOngoing ? undefined : (data.cognitiveLoad || 'medium'),
        priority: isOngoing ? undefined : data.priority,
        estimatedHours: isOngoing ? undefined : data.estimatedHours,
        order: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      setTasks(prev => [...prev, created]);
      return created;
    },
    updateTask: async (id: string, updates: any) => {
      if (rejectReschedule.current && Object.keys(updates).length === 1 && 'dueDate' in updates) {
        rejectReschedule.current = false;
        throw new Error('Preview reschedule rejected');
      }
      if (pipelineMoveRejection && updates.status === 'pipeline') {
        setPipelineMoveRejection(0);
        throw new ClientRejectedError(
          pipelineMoveRejection === 403 ? 'You do not have permission to move this task' : 'Too many requests',
          pipelineMoveRejection,
        );
      }
      if (rejectNextAssignment && updates.status === 'todo' && updates.assigneeIds?.length) {
        setRejectNextAssignment(false);
        throw Object.assign(new Error('Preview assignment rejected'), { status: 400 });
      }
      let result: Task = fixtureTasks[0];
      setTasks(prev => {
        const next = applyOptimisticTaskUpdate(prev, id, updates);
        result = next.find(t => t.id === id) || fixtureTasks[0];
        return next;
      });
      return result;
    },
    adjustBillableHours: async (id: string, ms: number) => {
      let result: Task = fixtureTasks[0];
      const now = new Date();
      setTasks(prev => {
        const next = applyOptimisticTaskUpdate(prev, id, { inProgressDurationMs: ms }, now);
        result = next.find(task => task.id === id) ?? result;
        return next;
      });
      return result;
    },
    deleteTask: async (id: string) => {
      if (rejectDelete.current) {
        rejectDelete.current = false;
        throw new Error('Preview delete rejected');
      }
      setTasks(prev => prev.filter(t => t.id !== id));
    },
    removeAssigneeOrDeleteTask: async (id: string) => setTasks(prev => prev.filter(t => t.id !== id)),
    shareTaskWithUser: async (id: string) => fixtureTasks.find(t => t.id === id) || fixtureTasks[0],
    reassignTaskFromUser: async (id: string) => fixtureTasks.find(t => t.id === id) || fixtureTasks[0],
    moveTask: async (id: string, userId: string, status: Task['status'], index?: number, dueDate?: string, updates?: Partial<Task>) => {
      if (rejectMove.current) {
        rejectMove.current = false;
        throw new Error('Preview move rejected');
      }
      setTasks(prev => {
        const moved = prev.find(task => task.id === id);
        if (!moved) return prev;
        if (index === undefined) return prev.map(task => task.id === id ? { ...task, ...updates, status, dueDate: dueDate ?? task.dueDate } : task);
        const column = prev.filter(task => task.id !== id && task.status === status && getTaskAssigneeIds(task).includes(userId))
          .sort((a, b) => compareTasksByDeadline(a, b, status));
        column.splice(index, 0, { ...moved, ...updates, status, dueDate: dueDate ?? moved.dueDate });
        const orders = new Map(column.map((task, order) => [task.id, order]));
        return prev.map(task => orders.has(task.id) ? { ...task, ...(task.id === id ? column[index] : {}), order: orders.get(task.id)! } : task);
      });
    },
    reorderTasks: async () => {},
    duplicateTaskToBoard: async (params: any) => {
      const source = fixtureTasks.find(t => t.id === params.taskId) || fixtureTasks[0];
      const next: Task = {
        ...source,
        id: `t-dup-${Date.now()}`,
        userId: params.targetUserId,
        assigneeIds: [params.targetUserId],
        title: params.title || source.title,
        status: params.targetStatus || 'todo',
        dueDate: params.targetDueDate,
        cognitiveLoad: params.targetCognitiveLoad || source.cognitiveLoad || 'medium',
        priority: params.targetPriority || source.priority,
        estimatedHours: params.targetEstimatedHours ?? source.estimatedHours,
        isSubtask: true,
        parentTaskId: source.id,
        parentTaskTitle: source.title,
      };
      setTasks(prev => [...prev, next]);
      return { task: next };
    },
  };

  return <PreviewContext.Provider value={value}>{children}</PreviewContext.Provider>;
};

export const useAuth = () => useContext(PreviewContext);
export const useWorkspace = () => useContext(PreviewContext);
export const useClickUp = () => useContext(PreviewContext);
export const useBoardUi = () => useContext(PreviewContext);
