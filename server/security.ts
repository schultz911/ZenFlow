import type { Request, Response, NextFunction } from 'express';
import { getTaskAssigneeIds } from '../src/domain/taskTransitions';
import { createHmac, timingSafeEqual } from 'node:crypto';
import {
  getSuperadminEmail,
  SUPERADMIN_EMAIL,
  type MemberLike as Member,
  isSuperadmin,
  isAdminMember,
  isBusinessLead,
  isCreativeDirector,
  isClusterLead,
  isAccountsMember,
  hasAuthorizedSpecialRole,
  canCreatePipelineTask,
  canAssignTask,
  canManageMembers,
  canEdit,
  canEditTask,
  canAssignToDiscipline,
} from '../src/domain/permissions';

export {
  getSuperadminEmail,
  SUPERADMIN_EMAIL,
  type Member,
  isSuperadmin,
  isAccountsMember,
  hasAuthorizedSpecialRole,
  canCreatePipelineTask,
  canEdit,
};
export const SESSION_COOKIE = 'zenflow_identity';
export interface Identity { email?: string; email_verified?: boolean; exp: number; firebase?: { sign_in_provider?: string } }

// Explicit response fields: future credential fields are private by default.
export function publicMember(user: unknown): Record<string, unknown> {
  const source = user && typeof user === 'object' ? (user as Record<string, unknown>) : {};
  const result: Record<string, unknown> = {};
  for (const key of [
    'id', 'name', 'email', 'role', 'avatarColor', 'createdAt', 'order', 'designation',
    'isCreativeDirector', 'creativeDirectorId',
    'isAdministrator', 'isBusinessLead', 'isClusterLead', 'isTeamLead', 'isAccountManager',
    'isContentLead', 'isArtDirector', 'isContentSpecialist', 'isBrandDesigner', 'clusterLeadId',
    'selectedClickupSpaceId', 'selectedClickupSpaceName', 'clickupUserId', 'clickupUsername',
  ]) {
    if (source[key] !== undefined) result[key] = source[key];
  }
  result.clickupConnected = Boolean(source.clickupApiKey || source.clickupConnected);
  return result;
}
export function redactPayload(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redactPayload);
  if (!value || typeof value !== 'object') return value;
  const obj = value as Record<string, unknown>;
  if (
    typeof obj.id === 'string' &&
    typeof obj.email === 'string' &&
    typeof obj.requestedAt !== 'string' &&
    (typeof obj.role === 'string' || obj.role === undefined)
  ) {
    return publicMember(obj);
  }
  // Task fields are explicitly constructed by handlers and contain no credentials.
  if ((typeof obj.userId === 'string' || obj.userId === undefined || obj.userId === null) && typeof obj.title === 'string' &&
    !['secret', 'private_key', 'clickupApiKey'].some(key => key in obj)) return obj;
  return Object.fromEntries(Object.entries(obj).filter(([key]) => !['secret', 'private_key', 'clickupApiKey'].includes(key))
    .map(([key, item]) => [key, redactPayload(item)]));
}
export function validSignature(raw: Buffer | undefined, signature: unknown, secret: string | undefined): boolean {
  if (!raw || !secret || typeof signature !== 'string' || !/^[a-f0-9]{64}$/i.test(signature)) return false;
  return timingSafeEqual(createHmac('sha256', secret).update(raw).digest(), Buffer.from(signature, 'hex'));
}
export function readCookie(req: Request): string {
  const part = req.headers.cookie?.split(';').find(item => item.trim().startsWith(`${SESSION_COOKIE}=`));
  try { return part ? decodeURIComponent(part.trim().slice(SESSION_COOKIE.length + 1)) : ''; } catch { return ''; }
}
export function sameOriginMutation(req: Request): boolean {
  if (req.get('x-zenflow-request') !== '1') return false;
  const origin = req.get('origin');
  if (!origin) return true; // CLI/non-browser callers still require the non-simple header.
  try { return new URL(origin).origin === `${req.protocol}://${req.get('host')}`; } catch { return false; }
}

const extractRequestedAssignees = (input: Record<string, any>): string[] => {
  if (Array.isArray(input.assigneeIds)) {
    return Array.from(
      new Set(
        input.assigneeIds
          .filter((uid: unknown): uid is string => typeof uid === 'string' && Boolean(uid.trim()))
          .map(uid => uid.trim())
      )
    );
  }
  if (typeof input.userId === 'string' && input.userId.trim()) {
    return [input.userId.trim()];
  }
  return [];
};

const CLICKUP_SELF_EDIT_KEYS = new Set([
  'clickupApiKey',
  'selectedClickupSpaceId',
  'selectedClickupSpaceName',
  'clickupUserId',
  'clickupUsername',
]);

export function createApiSecurity(options: {
  getStore: () => { users: Member[]; tasks: { id: string; owningClusterId?: string; userId?: string; assigneeIds?: string[]; team?: string; status?: string }[] };
  verify: (token: string) => Promise<Identity>;
  ensureSuperadmin?: () => Member | undefined;
}) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const routePath = req.path.replace(/^\/api(?=\/)/, '').replace(/\/+$/, '') || '/';
    if (req.method === 'GET' && routePath === '/health') return next();
    // ClickUp inbound webhook uses HMAC signature verification instead of a Google session.
    if (req.method === 'POST' && routePath === '/clickup/webhook') return next();
    const bearer = req.get('authorization')?.match(/^Bearer (\S+)$/)?.[1];
    const token = bearer || readCookie(req);
    if (!token) return res.status(401).json({ error: 'Google authentication required' });
    if (!['GET', 'HEAD'].includes(req.method) && !bearer && !sameOriginMutation(req)) return res.status(403).json({ error: 'Invalid request origin' });
    try {
      const identity: Identity = res.locals.verifiedIdentity ?? await options.verify(token);
      if (!identity.email_verified || identity.firebase?.sign_in_provider !== 'google.com' || !identity.email || identity.exp * 1000 <= Date.now()) {
        return res.status(401).json({ error: 'A verified Google identity is required' });
      }
      const store = options.getStore();
      const normalizedEmail = identity.email.trim().toLowerCase();
      let caller = store.users.find(user => user.email.toLowerCase() === normalizedEmail);
      if (!caller && isSuperadmin({ email: normalizedEmail })) {
        caller = options.ensureSuperadmin?.() || store.users.find(user => user.email.toLowerCase() === normalizedEmail);
        if (!caller) {
          caller = {
            id: 'user-superadmin-kiran',
            email: getSuperadminEmail(),
            role: 'administrator',
            isAdministrator: true,
            isCreativeDirector: true,
            designation: 'Creative Director',
          };
          store.users.unshift(caller);
        }
      }
      if (!caller) return res.status(403).json({ error: 'Account not registered in ZenFlow' });
      res.locals.verifiedIdentity = identity;
      res.locals.caller = caller;
      res.locals.identityExpiresAt = identity.exp * 1000;
      const superadmin = isSuperadmin(caller);
      const isCallerAdmin = isAdminMember(caller) || isBusinessLead(caller);
      const isCallerCD = isCreativeDirector(caller);
      const isCallerClusterLead = isClusterLead(caller);
      const manager = canManageMembers(caller);
      const denied = () => res.status(403).json({ error: 'You do not have permission for this operation' });
      const owner = (id: unknown) => store.users.find(user => user.id === id);
      const edit = (id: unknown) => canEdit(caller, owner(id));
      const canEditTaskLocal = (task: { userId?: string; assigneeIds?: string[]; status?: string } | undefined) =>
        canEditTask(caller, task, store.users);
      const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? { ...req.body } : {};
      if (!res.locals.authorizationBody) res.locals.authorizationBody = { ...body };
      req.body = body;

      if (routePath.startsWith('/audit/') && !manager) return denied();
      if (routePath.startsWith('/access-requests') && !manager) return denied();
      if (routePath.startsWith('/firestore/') && req.method !== 'GET' && !superadmin) return denied();
      if (routePath.startsWith('/clickup/webhook/') && req.method === 'DELETE' && !superadmin) return denied();
      if (routePath === '/clickup/webhook/register' && req.method === 'POST' && !superadmin) return denied();
      if ((routePath === '/clickup/spaces' || routePath === '/clickup/lists') && req.method === 'POST' && !manager && !canCreatePipelineTask(caller)) {
        return denied();
      }
      if (routePath === '/clickup/sync-user-tasks' && body.userId !== caller.id && !edit(body.userId)) return denied();
      if (routePath === '/auth/verify-email') body.email = caller.email;

      if (routePath === '/users/remap-tasks' && !superadmin) return denied();
      if (routePath === '/users' && req.method === 'POST') {
        if (!manager) return denied();
        const existing = store.users.find(user => user.email.toLowerCase() === String(body.email || '').toLowerCase());
        const forbiddenPrivilegeGrant =
          body.role === 'administrator' ||
          Boolean(body.isAdministrator) ||
          Boolean(body.isBusinessLead) ||
          Boolean(body.isCreativeDirector) ||
          Boolean(body.isClusterLead);
        if (!superadmin && !isCallerAdmin && (forbiddenPrivilegeGrant || (existing && (!edit(existing.id) || existing.isCreativeDirector || isAdminMember(existing) || isBusinessLead(existing))))) {
          return denied();
        }
        if (!superadmin && !isCallerAdmin) {
          delete body.designation;
          if (isCallerCD) {
            if (body.creativeDirectorId !== undefined && body.creativeDirectorId !== '' && body.creativeDirectorId !== caller.id) {
              return denied();
            }
            if (body.clusterLeadId !== undefined && body.clusterLeadId !== '' && body.clusterLeadId !== caller.id) {
              return denied();
            }
            body.creativeDirectorId = caller.id;
          } else if (isCallerClusterLead) {
            if (body.clusterLeadId !== undefined && body.clusterLeadId !== '' && body.clusterLeadId !== caller.id) {
              return denied();
            }
            if (body.creativeDirectorId !== undefined && body.creativeDirectorId !== '' && body.creativeDirectorId !== caller.creativeDirectorId) {
              return denied();
            }
            body.clusterLeadId = caller.id;
            if (caller.creativeDirectorId) body.creativeDirectorId = caller.creativeDirectorId;
          }
        }
      }
      const userMatch = routePath.match(/^\/users\/([^/]+)$/);
      if (userMatch && ['PUT', 'DELETE'].includes(req.method)) {
        const target = owner(decodeURIComponent(userMatch[1]));
        const onlyClickupSelfFields = req.method === 'PUT' && target?.id === caller.id &&
          Object.keys(body).length > 0 && Object.keys(body).every(key => CLICKUP_SELF_EDIT_KEYS.has(key));
        if (target && !edit(target.id) && !onlyClickupSelfFields) return denied();
        if (target && !superadmin && !isCallerAdmin && (isAdminMember(target) || isBusinessLead(target) || (isCreativeDirector(target) && target.id !== caller.id))) {
          return denied();
        }
        if (req.method === 'DELETE' && (!manager || (target && isSuperadmin(target)))) return denied();
        if (req.method === 'PUT') {
          const forbiddenSelfOrPeerEscalation =
            body.role === 'administrator' ||
            body.isAdministrator !== undefined ||
            body.isBusinessLead !== undefined ||
            body.isCreativeDirector !== undefined ||
            body.isClusterLead !== undefined ||
            body.designation !== undefined;
          if (!superadmin && !isCallerAdmin && forbiddenSelfOrPeerEscalation) return denied();
          if (!superadmin && !isCallerAdmin && body.email !== undefined) return denied();
          if (!manager && !onlyClickupSelfFields) return denied();
          if (!superadmin && !isCallerAdmin && body.creativeDirectorId !== undefined && body.creativeDirectorId !== caller.id) return denied();
          if (!superadmin && !isCallerAdmin && body.clusterLeadId !== undefined && body.clusterLeadId !== caller.id) return denied();
          if (body.clickupApiKey !== undefined && target?.id !== caller.id && !superadmin) return denied();
        }
      }
      if (routePath === '/tasks/pipeline-bundle' && req.method === 'POST') {
        if (!canCreatePipelineTask(caller)) return denied();
      }
      if (routePath === '/tasks' && req.method === 'POST') {
        const requestedAssignees = extractRequestedAssignees(body);
        const requestedStatus = body.status || 'pipeline';
        if (requestedAssignees.length === 0) {
          if (!canCreatePipelineTask(caller)) return denied();
          if (requestedStatus !== 'pipeline' && !canAssignTask(caller)) return denied();
        } else {
          if (requestedAssignees.some(uid => !edit(uid))) return denied();
        }
      }
      // Delegation (/tasks/:id/duplicate) is intentionally available to every authenticated member, across boards.
      const taskMatch = routePath.match(/^\/tasks\/([^/]+)$/);
      if (taskMatch && ['PUT', 'DELETE'].includes(req.method)) {
        const task = store.tasks.find(item => item.id === decodeURIComponent(taskMatch[1]));
        const isPipeline = task ? (task.status === 'pipeline' || getTaskAssigneeIds(task).length === 0) : false;
        if (task) {
          if (isPipeline && (isCallerCD || isCallerAdmin || isCallerClusterLead)) {
            // Leadership can edit and assign pipeline tasks across all teams
          } else if (!canEditTaskLocal(task)) {
            return denied();
          }
        }
        if (req.method === 'PUT') {
          if (body.owningClusterId !== undefined && body.owningClusterId !== task?.owningClusterId && !superadmin && !isAdminMember(caller)) return denied();
          if (body.team !== undefined && task?.team && body.team !== task.team && !superadmin && !isCallerAdmin) return denied();
          const requestedAssignees = extractRequestedAssignees(body);
          const existingAssignees = new Set(getTaskAssigneeIds(task));
          for (const uid of requestedAssignees) {
            if (isCallerCD || isCallerAdmin || isCallerClusterLead) {
              const targetUser = store.users.find(u => u.id === uid);
              const taskTeam = task?.team || (task?.userId && store.users.find(u => u.id === task.userId)?.role);
              if (!canAssignToDiscipline(taskTeam, targetUser)) {
                return res.status(400).json({ error: `Cannot assign task to a user of a different discipline (${targetUser?.role} != ${taskTeam})` });
              }
            } else if (!existingAssignees.has(uid) && !edit(uid)) {
              return denied();
            }
          }
        }
      }
      if (routePath === '/tasks/reorder' && req.method === 'POST' && Array.isArray(body.updates)) {
        const tasks = new Map(store.tasks.map(task => [task.id, task]));
        for (const update of body.updates) {
          if (!update || typeof update !== 'object') continue;
          const task = tasks.get(update.id);
          const isPipeline = task ? (task.status === 'pipeline' || getTaskAssigneeIds(task).length === 0) : false;
          if (task && !(isPipeline && (isCallerCD || isCallerAdmin || isCallerClusterLead)) && !canEditTaskLocal(task)) {
            return denied();
          }
          const requestedAssignees = extractRequestedAssignees(update);
          const existingAssignees = new Set(getTaskAssigneeIds(task));
          for (const uid of requestedAssignees) {
            if (isCallerCD || isCallerAdmin || isCallerClusterLead) {
              const targetUser = store.users.find(u => u.id === uid);
              const taskTeam = task?.team || (task?.userId && store.users.find(u => u.id === task.userId)?.role);
              if (!canAssignToDiscipline(taskTeam, targetUser)) {
                return res.status(400).json({ error: `Cannot assign task to a user of a different discipline (${targetUser?.role} != ${taskTeam})` });
              }
            } else if (!existingAssignees.has(uid) && !edit(uid)) {
              return denied();
            }
          }
        }
      }

      // Existing integration handlers consume these values; overwrite every caller assertion.
      req.headers['x-caller-user-id'] = caller.id;
      req.headers['x-caller-email'] = caller.email;
      req.headers['x-is-superadmin'] = String(superadmin);
      req.headers.issuperadmin = String(superadmin);
      body.callerUserId = caller.id;
      body.callerEmail = caller.email;
      body.isSuperadmin = superadmin;
      if (!res.locals.responseRedacted) {
        const json = res.json.bind(res);
        res.json = ((value: unknown) => json(redactPayload(value))) as Response['json'];
        res.locals.responseRedacted = true;
      }
      res.setHeader('Cache-Control', 'private, no-cache, must-revalidate');
      return next();
    } catch {
      return res.status(401).json({ error: 'Google session expired or invalid' });
    }
  };
}
