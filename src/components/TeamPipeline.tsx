import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import { useAuth, useWorkspace } from '../context/DashboardContext';
import { ClientRejectedError } from '../lib/api';
import { Task, User, RoleFilter } from '../types';
import { formatDateOnly, getCognitiveLoadLabel, getDaysRemaining, getTaskAssigneeIds, getTaskBillableMs, formatBillableHours } from '../utils/workload';
import { useAnchoredPopover, usePortaledMenuKeyboard } from '../hooks/useAnchoredPopover';
import {
  Inbox,
  Plus,
  UserX,
  Clock,
  Edit2,
  Trash2,
  GripVertical,
  Shield,
  FileText,
  Palette,
  CornerDownRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Flag,
  MoreHorizontal,
} from 'lucide-react';

interface TeamPipelineProps {
  roleFilter: RoleFilter;
  tasks: Task[];
  users: User[];
  globalSearch?: string;
  assignmentNotice: { taskId: string } | null;
  onClearSearch: () => void;
  onOpenCreateModal: () => void;
  onOpenAssignmentModal: (task: Task) => void;
  onEditTask: (task: Task) => void;
  onDeleteTask: (task: Task) => void;
  onDragTaskStart?: (task: Task) => void;
  onDragTaskEnd?: () => void;
}

const DISCIPLINE_ICONS: Record<string, React.FC<{ className?: string }>> = {
  content: FileText,
  design: Palette,
};

function PipelineScrollControls({ rowRef, tasks }: { rowRef: React.RefObject<HTMLDivElement | null>; tasks: Task[] }) {
  const [page, setPage] = useState({ first: 0, last: 0, hasPrevious: false });
  const [hasMoreCards, setHasMoreCards] = useState(false);
  const nextCardsRef = useRef<HTMLButtonElement>(null);
  const updateScrollCue = useCallback(() => {
    const row = rowRef.current;
    if (!row) return;
    const hasMore = row.scrollWidth - row.clientWidth - row.scrollLeft > 2;
    if (!hasMore && document.activeElement === nextCardsRef.current) row.focus({ preventScroll: true });
    setHasMoreCards(hasMore);
    const { left, right } = row.getBoundingClientRect();
    const cards = row.children;
    let low = 0;
    let high = cards.length;
    while (low < high) {
      const mid = Math.floor((low + high) / 2);
      if (cards[mid].getBoundingClientRect().left < left - 2) low = mid + 1;
      else high = mid;
    }
    const firstIndex = low;
    low = 0;
    high = cards.length;
    while (low < high) {
      const mid = Math.floor((low + high) / 2);
      if (cards[mid].getBoundingClientRect().right <= right + 2) low = mid + 1;
      else high = mid;
    }
    const lastIndex = low - 1;
    const first = firstIndex <= lastIndex ? firstIndex + 1 : 0;
    const last = firstIndex <= lastIndex ? lastIndex + 1 : 0;
    const hasPrevious = row.scrollLeft > 2;
    setPage(previous => previous.first === first && previous.last === last && previous.hasPrevious === hasPrevious
      ? previous : { first, last, hasPrevious });
  }, [rowRef]);

  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    updateScrollCue();
    row.addEventListener('scroll', updateScrollCue);
    const observer = new ResizeObserver(updateScrollCue);
    observer.observe(row);
    Array.from(row.children).forEach(card => observer.observe(card));
    return () => { row.removeEventListener('scroll', updateScrollCue); observer.disconnect(); };
  }, [rowRef, tasks, updateScrollCue]);

  const scrollCards = (direction: -1 | 1) => {
    const row = rowRef.current;
    if (!row) return;
    const { left, right } = row.getBoundingClientRect();
    const cards = Array.from(row.children);
    const firstVisible = cards.findIndex(card => card.getBoundingClientRect().left >= left - 2);
    const pageSize = Math.max(1, page.last - page.first + 1);
    const target = direction === 1
      ? cards.find(card => card.getBoundingClientRect().right > right + 2)
      : cards[Math.max(0, firstVisible - pageSize)];
    const padding = parseFloat(getComputedStyle(row).scrollPaddingLeft) || 0;
    row.scrollBy({
      left: target ? target.getBoundingClientRect().left - left - padding : direction * row.clientWidth,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  };

  return <>
    {(hasMoreCards || page.hasPrevious) && (
      <div className="hidden items-center justify-end gap-2 px-3 pb-2 sm:flex">
        <span className="text-xs tabular-nums text-[var(--text-secondary)]" aria-live="polite">
          {page.first > 0 ? `${page.first}–${page.last} of ${tasks.length}` : `${tasks.length} briefs`}
        </span>
        <button type="button" className="icon-button aria-disabled:opacity-40" aria-label="Previous Pipeline cards" aria-disabled={!page.hasPrevious}
          onClick={() => { if (page.hasPrevious) scrollCards(-1); }}><ChevronLeft aria-hidden="true" className="h-4 w-4" /></button>
        <button type="button" className="icon-button aria-disabled:opacity-40" aria-label="Next Pipeline cards" aria-disabled={!hasMoreCards}
          onClick={() => { if (hasMoreCards) scrollCards(1); }}><ChevronRight aria-hidden="true" className="h-4 w-4" /></button>
      </div>
    )}
    {hasMoreCards && (
      <div className="flex justify-end px-3 pb-2 sm:hidden">
        <button ref={nextCardsRef} type="button" onClick={() => scrollCards(1)} className="button-secondary mobile-tap-control">
          Next cards <ChevronRight aria-hidden="true" className="h-4 w-4" />
        </button>
      </div>
    )}
  </>;
}

export const TeamPipeline: React.FC<TeamPipelineProps> = React.memo(({
  roleFilter,
  tasks,
  users,
  globalSearch = '',
  assignmentNotice,
  onClearSearch,
  onOpenCreateModal,
  onOpenAssignmentModal,
  onEditTask,
  onDeleteTask,
  onDragTaskStart,
  onDragTaskEnd,
}) => {
  const {
    canCreatePipelineTask,
    canAssignTask,
  } = useAuth();
  const { tasks: workspaceTasks, updateTask } = useWorkspace();

  const [filterMode, setFilterMode] = useState<'all' | 'unassigned' | 'assigned'>('all');
  const desktopAllFilterRef = useRef<HTMLButtonElement>(null);
  const compactAllFilterRef = useRef<HTMLButtonElement>(null);
  const scrollRowRef = useRef<HTMLDivElement>(null);
  const collapseButtonRef = useRef<HTMLButtonElement>(null);
  const assignmentOrigin = useRef<{ taskId: string; neighbors: string[]; scrollLeft: number; trigger: Element | null } | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [moveError, setMoveError] = useState<{ message: string; retryTaskId?: string } | null>(null);
  const movePending = useRef(false);
  const [mobileMenuTask, setMobileMenuTask] = useState<Task | null>(null);
  const mobileMenuTriggerRef = useRef<HTMLButtonElement>(null);
  const mobileMenuPopRef = useRef<HTMLDivElement>(null);
  const userToggledCollapseRef = useRef(false);
  const canManagePipeline = canAssignTask || canCreatePipelineTask;
  const closeMobileMenu = useCallback(() => setMobileMenuTask(null), []);
  const { position: mobileMenuPos } = useAnchoredPopover({
    isOpen: Boolean(mobileMenuTask && canManagePipeline),
    triggerRef: mobileMenuTriggerRef,
    popoverRef: mobileMenuPopRef,
    onClose: closeMobileMenu,
    align: 'right',
    gap: 4,
    fallbackWidth: 168,
    fallbackHeight: 128,
    dismissOnOutOfView: true,
  });

  usePortaledMenuKeyboard(canManagePipeline ? mobileMenuTask?.id ?? null : null, mobileMenuTriggerRef, mobileMenuPopRef, closeMobileMenu);

  const userMap = useMemo(() => {
    const map = new Map<string, User>();
    for (const u of users) {
      map.set(u.id, u);
    }
    return map;
  }, [users]);

  const pipelineTasks = useMemo(() => {
    const map = new Map<string, Task>();
    for (const task of tasks) {
      if (!task || !task.id) continue;
      if (task.status !== 'pipeline') continue;

      const firstAssignee = getTaskAssigneeIds(task)[0];
      const taskTeam = task.team || (firstAssignee ? userMap.get(firstAssignee)?.role : undefined) || 'content';
      if (taskTeam !== 'content' && taskTeam !== 'design') continue;
      if (roleFilter === 'all' || taskTeam === roleFilter) {
        map.set(task.id, task);
      }
    }
    return Array.from(map.values()).sort((a, b) => {
      const aHasDue = Boolean(a.dueDate);
      const bHasDue = Boolean(b.dueDate);
      if (aHasDue && bHasDue) {
        const cmp = a.dueDate!.localeCompare(b.dueDate!);
        if (cmp !== 0) return cmp;
      } else if (aHasDue !== bHasDue) {
        return aHasDue ? -1 : 1;
      }
      return (a.order ?? 0) - (b.order ?? 0);
    });
  }, [tasks, roleFilter, userMap]);

  const totalCount = pipelineTasks.length;
  const unassignedCount = useMemo(() => {
    return pipelineTasks.filter(t => getTaskAssigneeIds(t).length === 0).length;
  }, [pipelineTasks]);
  const assignedCount = totalCount - unassignedCount;

  const [isCollapsed, setIsCollapsed] = useState(() =>
    unassignedCount === 0 && !canCreatePipelineTask
  );

  useEffect(() => {
    if (userToggledCollapseRef.current) return;
    setIsCollapsed(unassignedCount === 0 && !canCreatePipelineTask);
  }, [unassignedCount, canCreatePipelineTask]);

  useEffect(() => {
    if (globalSearch.trim()) {
      setIsCollapsed(false);
    }
  }, [globalSearch]);

  const handleToggleCollapse = () => {
    userToggledCollapseRef.current = true;
    setIsCollapsed(prev => !prev);
  };

  const displayedTasks = useMemo(() => {
    let result = pipelineTasks;

    if (filterMode === 'unassigned') {
      result = result.filter(t => getTaskAssigneeIds(t).length === 0);
    } else if (filterMode === 'assigned') {
      result = result.filter(t => getTaskAssigneeIds(t).length > 0);
    }
    return result;
  }, [pipelineTasks, filterMode]);


  const openAssignment = (task: Task, trigger = document.activeElement) => {
    const index = displayedTasks.findIndex(item => item.id === task.id);
    assignmentOrigin.current = {
      taskId: task.id,
      neighbors: [...displayedTasks.slice(index + 1), ...displayedTasks.slice(0, index).reverse()].map(item => item.id),
      scrollLeft: scrollRowRef.current?.scrollLeft ?? 0,
      trigger,
    };
    onOpenAssignmentModal(task);
  };

  useEffect(() => {
    const origin = assignmentOrigin.current;
    assignmentOrigin.current = null;
    if (!assignmentNotice || origin?.taskId !== assignmentNotice.taskId) return;
    const frame = requestAnimationFrame(() => {
      const row = scrollRowRef.current;
      const cards = Array.from(row?.querySelectorAll<HTMLElement>('[data-pipeline-task]') ?? []);
      const original = cards.find(card => card.dataset.pipelineTask === origin.taskId);
      const fallback = origin.neighbors.map(id => cards.find(card => card.dataset.pipelineTask === id)).find(Boolean);
      if (row) row.scrollLeft = origin.scrollLeft;
      const trigger = origin.trigger;
      const focusCard = original ?? fallback;
      const cardBounds = focusCard?.getBoundingClientRect();
      const rowBounds = row?.getBoundingClientRect();
      const cardIsInView = Boolean(cardBounds && rowBounds &&
        cardBounds.left >= rowBounds.left - 2 && cardBounds.right <= rowBounds.right + 2);
      if (trigger instanceof HTMLElement && original?.contains(trigger) && trigger.getClientRects().length) {
        trigger.focus({ preventScroll: cardIsInView });
      } else {
        const title = focusCard?.querySelector<HTMLElement>('[data-pipeline-title]');
        if (title) title.focus({ preventScroll: cardIsInView });
        else collapseButtonRef.current?.focus();
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [assignmentNotice]);


  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
    if (!isDragOver) setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setIsDragOver(false);
    }
  };

  const moveToPipeline = async (taskId: string) => {
    if (movePending.current) return;
    const task = workspaceTasks.find(item => item.id === taskId);
    if (!task) {
      setMoveError({ message: 'This task is no longer on the board. Check the current tasks before moving work.' });
      return;
    }
    setMoveError(null);
    if (task.status === 'pipeline') return;
    movePending.current = true;
    try {
      await updateTask(taskId, {
        status: 'pipeline',
        team: task.team || (roleFilter === 'all' ? 'content' : roleFilter),
      });
    } catch (error) {
      const reason = error instanceof ClientRejectedError ? error : null;
      const nextStep = reason?.status === 429 ? 'Wait a moment, then retry.'
        : reason?.status === 401 ? 'Sign in again before moving the task.'
        : reason?.status === 403 ? 'Ask a lead with permission to move it.'
        : reason?.status === 404 || reason?.status === 409 ? 'Check the task’s current status on the board before moving it again.'
        : 'Open the task to check its details before moving it again.';
      setMoveError({
        message: `Couldn’t move “${task.title}” to Pipeline. ${reason ? `${reason.message.replace(/[.!?]+$/, '')}. ` : ''}${nextStep}`,
        retryTaskId: reason?.status === 429 ? taskId : undefined,
      });
    } finally {
      movePending.current = false;
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    let taskId = '';
    try {
      const raw = e.dataTransfer.getData('application/json');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.taskId) taskId = parsed.taskId;
      }
    } catch {
      // ignore
    }

    if (!taskId) {
      taskId = e.dataTransfer.getData('text/plain').trim();
    }

    if (tasks.some(task => task.id === taskId)) void moveToPipeline(taskId);
  };

  const DisciplineIcon = roleFilter === 'all' ? Inbox : (DISCIPLINE_ICONS[roleFilter] || Inbox);
  const pipelineHeading = roleFilter === 'all'
    ? 'Team Pipeline'
    : `${roleFilter === 'content' ? 'Content' : 'Design'} Pipeline`;

  return (
    <section
      id="workspace-pipeline"
      data-dialog-focus-fallback
      tabIndex={-1}
      aria-label={pipelineHeading}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`ledger-frame mb-4 transition-colors ${
        isDragOver
          ? 'border-[#1d4ed8] dark:border-blue-400 bg-blue-50/40 dark:bg-blue-950/20'
          : ''
      }`}
    >
      {/* Top Ruled Ledger Band (click bar anywhere outside buttons to toggle) */}
      <div
        onClick={e => {
          if ((e.target as HTMLElement).closest('button, a, input, select')) return;
          handleToggleCollapse();
        }}
        title={isCollapsed ? `Click bar to expand ${pipelineHeading}` : `Click bar to collapse ${pipelineHeading}`}
        className={`ledger-band flex items-center justify-between gap-2 px-3.5 py-2.5 sm:px-5 cursor-pointer select-none ${isCollapsed ? 'border-b-transparent' : ''}`}
      >
        <div className="flex items-center gap-x-2 gap-y-0.5 sm:gap-2.5 min-w-0 flex-wrap">
          <DisciplineIcon aria-hidden="true" className="h-4 w-4 text-[var(--accent-ink)] shrink-0" />
          <h2 className="text-[13px] font-bold tracking-tight text-[var(--text-primary)] whitespace-nowrap">
            {pipelineHeading}
          </h2>
          <span className="text-xs font-medium text-[var(--text-secondary)] tabular-nums whitespace-nowrap">
            {totalCount} total
          </span>
          {unassignedCount > 0 && (
            <>
              <span aria-hidden="true" className="hidden sm:inline text-[var(--text-muted)] text-xs">·</span>
              <span className="text-xs font-semibold text-amber-700 dark:text-amber-400 tabular-nums whitespace-nowrap">
                {unassignedCount} unassigned
              </span>
            </>
          )}
        </div>

        {/* Create Brief, Inline md+ Filter Tabs & Collapse Toggle */}
        <div className="flex items-center gap-2 shrink-0">
          {!isCollapsed && (
            <div role="group" aria-label="Filter Pipeline briefs" className="pipeline-filters hidden md:flex items-center rounded-[7px] bg-[var(--surface-subtle)] ring-1 ring-inset ring-[var(--border)] text-[11px] font-semibold">
              <button
                ref={desktopAllFilterRef}
                type="button"
                aria-pressed={filterMode === 'all'}
                title="Show all deliverables in pipeline"
                onClick={() => setFilterMode('all')}
                className={`min-h-[var(--control-height)] px-2.5 py-1 rounded-[5px] transition-colors cursor-pointer tabular-nums ${
                  filterMode === 'all'
                    ? 'bg-[var(--surface)] text-[var(--text-primary)] border border-[var(--border)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                }`}
              >
                All ({totalCount})
              </button>
              <button
                type="button"
                aria-pressed={filterMode === 'unassigned'}
                title="Filter to unassigned deliverables"
                onClick={() => setFilterMode('unassigned')}
                className={`min-h-[var(--control-height)] px-2.5 py-1 rounded-[5px] transition-colors cursor-pointer tabular-nums ${
                  filterMode === 'unassigned'
                    ? 'bg-[var(--surface)] text-amber-700 dark:text-amber-400 border border-[var(--border)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                }`}
              >
                Unassigned ({unassignedCount})
              </button>
              <button
                type="button"
                aria-pressed={filterMode === 'assigned'}
                title="Filter to assigned deliverables waiting in pipeline"
                onClick={() => setFilterMode('assigned')}
                className={`min-h-[var(--control-height)] px-2.5 py-1 rounded-[5px] transition-colors cursor-pointer tabular-nums ${
                  filterMode === 'assigned'
                    ? 'bg-[var(--surface)] text-[var(--accent-ink)] border border-[var(--border)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                }`}
              >
                Assigned ({assignedCount})
              </button>
            </div>
          )}


          {canCreatePipelineTask ? (
            <button
              type="button"
              onClick={onOpenCreateModal}
              title="Create a new multi-discipline Content or Design pipeline brief"
              className="button-primary mobile-tap-control whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New Brief</span>
            </button>
          ) : (
            <div
              title="Task creation is restricted to Accounts team members and authorized leadership"
              className="flex items-center gap-1.5 rounded-[7px] border border-[var(--border)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-secondary)] bg-[var(--surface)] whitespace-nowrap"
            >
              <Shield className="h-3 w-3" />
              <span>View-Only</span>
            </div>
          )}

          <button
            type="button"
            ref={collapseButtonRef}
            aria-expanded={!isCollapsed}
            aria-controls="team-pipeline-body"
            onClick={handleToggleCollapse}
            title={isCollapsed ? 'Expand pipeline' : 'Collapse pipeline'}
            aria-label={isCollapsed ? 'Expand pipeline' : 'Collapse pipeline'}
            className="icon-button border border-[var(--border)] bg-[var(--surface)] shrink-0"
          >
            {isCollapsed ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {moveError && (
        <div className="callout callout-danger mx-3 my-2 flex flex-wrap items-center gap-2">
          <p role="alert" className="min-w-0 flex-1 wrap-anywhere">{moveError.message}</p>
          {moveError.retryTaskId && (
            <button type="button" className="button-secondary" onClick={() => {
              collapseButtonRef.current?.focus({ preventScroll: true });
              if (moveError.retryTaskId) void moveToPipeline(moveError.retryTaskId);
            }}>
              Retry
            </button>
          )}
        </div>
      )}

      {/* Horizontal Scrollable Swimlane-Style Cards Strip */}
      {!isCollapsed && (
        <div id="team-pipeline-body" className="bg-[var(--surface)]">
          <div className="md:hidden px-3 sm:px-5 pt-2.5 flex items-center justify-between gap-2 flex-wrap">
            <div role="group" aria-label="Filter Pipeline briefs" className="pipeline-filters flex items-center rounded-[7px] bg-[var(--surface-subtle)] p-0.5 border border-[var(--border)] text-[11px] font-semibold">
              <button
                ref={compactAllFilterRef}
                type="button"
                aria-pressed={filterMode === 'all'}
                title="Show all deliverables in pipeline"
                onClick={() => setFilterMode('all')}
                className={`mobile-tap-control px-2.5 py-1 sm:min-h-0 rounded-[5px] transition-colors cursor-pointer tabular-nums ${
                  filterMode === 'all'
                    ? 'bg-[var(--surface)] text-[var(--text-primary)] border border-[var(--border)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                }`}
              >
                All ({totalCount})
              </button>
              <button
                type="button"
                aria-pressed={filterMode === 'unassigned'}
                title="Filter to unassigned deliverables"
                onClick={() => setFilterMode('unassigned')}
                className={`mobile-tap-control px-2.5 py-1 sm:min-h-0 rounded-[5px] transition-colors cursor-pointer tabular-nums ${
                  filterMode === 'unassigned'
                    ? 'bg-[var(--surface)] text-amber-700 dark:text-amber-400 border border-[var(--border)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                }`}
              >
                Unassigned ({unassignedCount})
              </button>
              <button
                type="button"
                aria-pressed={filterMode === 'assigned'}
                title="Filter to assigned deliverables waiting in pipeline"
                onClick={() => setFilterMode('assigned')}
                className={`mobile-tap-control px-2.5 py-1 sm:min-h-0 rounded-[5px] transition-colors cursor-pointer tabular-nums ${
                  filterMode === 'assigned'
                    ? 'bg-[var(--surface)] text-[var(--accent-ink)] border border-[var(--border)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                }`}
              >
                Assigned ({assignedCount})
              </button>
            </div>
          </div>
          {displayedTasks.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-6 px-4 text-center">
              <Inbox className="h-4 w-4 text-[var(--text-muted)] mb-1.5" />
              <p className="text-xs font-semibold text-[var(--text-primary)]">
                {globalSearch.trim() || filterMode !== 'all'
                  ? 'No matching tasks in pipeline'
                  : `${pipelineHeading} is currently empty`}
              </p>
              <p className="text-xs text-[var(--text-secondary)] max-w-sm mt-0.5">
                {globalSearch.trim() || filterMode !== 'all'
                  ? 'Try clearing the workspace search or changing the filter mode.'
                  : canCreatePipelineTask
                  ? 'Create deliverables using New Brief to generate Content or Design pipeline tasks.'
                  : 'Unscheduled deliverables created by Accounts will appear here.'}
              </p>
              {(globalSearch.trim() || filterMode !== 'all') && (
                <div className="mt-2 flex flex-wrap justify-center gap-2">
                  {globalSearch.trim() && <button type="button" onClick={onClearSearch} className="button-secondary mobile-tap-control">Clear search</button>}
                  {filterMode !== 'all' && (
                    <button type="button" onClick={() => {
                      setFilterMode('all');
                      const desktopFilter = desktopAllFilterRef.current;
                      (desktopFilter?.getClientRects().length ? desktopFilter : compactAllFilterRef.current)?.focus();
                    }} className="button-secondary mobile-tap-control">Clear Pipeline filter</button>
                  )}
                </div>
              )}
              {canCreatePipelineTask && !globalSearch.trim() && filterMode === 'all' && (
                <button
                  type="button"
                  onClick={onOpenCreateModal}
                  className="button-primary mt-2.5"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>New Brief</span>
                </button>
              )}
            </div>
          ) : (
            <>
            <div ref={scrollRowRef} tabIndex={-1} role="region" aria-label="Pipeline cards" className="pipeline-card-row flex items-stretch overflow-x-auto p-3 snap-x snap-mandatory scroll-pl-3 sm:mx-3 sm:px-0 sm:scroll-pl-0">
              {displayedTasks.map(task => {
                const taskDiscipline = task.team === 'design' ? 'design' : 'content';
                const assigneeIds = getTaskAssigneeIds(task);
                const assignee = assigneeIds[0] ? userMap.get(assigneeIds[0]) : null;
                const cognitiveLabel = getCognitiveLoadLabel(task.cognitiveLoad, taskDiscipline);
                const dueDays = getDaysRemaining(task.dueDate);
                const showParentBreadcrumb = Boolean(
                  task.isSubtask &&
                  task.parentTaskTitle &&
                  !task.title.toLowerCase().startsWith(task.parentTaskTitle.trim().toLowerCase())
                );
                const billedMs = getTaskBillableMs(task);
                const priorityLabel = task.priority
                  ? `${task.priority.charAt(0).toUpperCase() + task.priority.slice(1)} priority`
                  : undefined;

                return (
                  <motion.div
                    data-pipeline-task={task.id}
                    key={task.id}
                    layout="position"
                    initial={false}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.15 }}
                    draggable={canManagePipeline}
                    onDragStartCapture={canManagePipeline ? (e: React.DragEvent) => {
                      const dragPayload = {
                        taskId: task.id,
                        status: 'pipeline',
                        userId: assigneeIds[0] || '',
                        team: taskDiscipline,
                        order: task.order,
                        title: task.title,
                        dueDate: task.dueDate,
                      };
                      e.dataTransfer.setData('application/json', JSON.stringify(dragPayload));
                      e.dataTransfer.setData('text/plain', task.id);
                      e.dataTransfer.effectAllowed = 'move';
                      onDragTaskStart?.(task);
                    } : undefined}
                    onDragEndCapture={canManagePipeline ? () => onDragTaskEnd?.() : undefined}
                    className={`task-card pipeline-card group relative shrink-0 snap-start flex flex-col justify-between p-2.5 select-none ${
                      canManagePipeline ? 'sm:cursor-grab sm:active:cursor-grabbing' : ''
                    }`}
                  >
                    <div>
                      {/* Top Row: Grip · Cognitive Load + Card Actions · Estimate */}
                      <div className="flex items-center justify-between gap-1.5 mb-1.5">
                        <div className="flex items-center gap-1.5 min-w-0 flex-wrap text-[11px]">
                          {canManagePipeline && (
                            <GripVertical
                              aria-hidden="true"
                              className="hidden sm:block h-3.5 w-3.5 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] transition-colors shrink-0 -ml-1"
                            />
                          )}
                          <span
                            title={`Cognitive Load: ${cognitiveLabel}`}
                            className="inline-flex items-center gap-1 font-semibold capitalize"
                          >
                            <span
                              aria-hidden="true"
                              className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                                task.cognitiveLoad === 'high'
                                  ? 'bg-[var(--danger-indicator)]'
                                  : task.cognitiveLoad === 'medium'
                                  ? 'bg-[var(--warning-indicator)]'
                                  : 'bg-[var(--success-indicator)]'
                              }`}
                            />
                            <span
                              className={
                                task.cognitiveLoad === 'high'
                                  ? 'text-red-700 dark:text-red-400'
                                  : task.cognitiveLoad === 'medium'
                                  ? 'text-amber-700 dark:text-amber-400'
                                  : 'text-[var(--text-secondary)]'
                              }
                            >
                              {task.cognitiveLoad} load
                            </span>
                          </span>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {task.estimatedHours !== undefined && task.estimatedHours > 0 && (
                            <span
                              title={`Estimated Effort: ${task.estimatedHours} hours`}
                              className="text-[11px] tabular-nums font-medium text-[var(--text-muted)] shrink-0"
                            >
                              {task.estimatedHours}h est
                            </span>
                          )}
                          {billedMs > 0 && <span className="text-[11px] tabular-nums text-[var(--text-muted)]">{formatBillableHours(billedMs)} billed</span>}
                          {canManagePipeline && (
                            <>
                              <button
                                ref={mobileMenuTask?.id === task.id ? mobileMenuTriggerRef : undefined}
                                type="button"
                                aria-haspopup="menu"
                                aria-expanded={mobileMenuTask?.id === task.id}
                                aria-label={`Actions for ${task.title}`}
                                title={`Actions for ${task.title}`}
                                onClick={e => {
                                  e.stopPropagation();
                                  mobileMenuTriggerRef.current = e.currentTarget;
                                  setMobileMenuTask(prev => (prev?.id === task.id ? null : task));
                                }}
                                className="mobile-tap-square sm:!min-w-6 sm:!min-h-6 -my-2 inline-flex items-center justify-center rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                              >
                                <MoreHorizontal className="h-4 w-4" />
                              </button>
                            </>
                          )}

                        </div>
                      </div>

                      {(task.client || task.project) && (
                        <p className="wrap-anywhere text-pretty text-[11px] sm:text-xs text-[var(--text-secondary)]">
                          {task.client && <span>{task.client}</span>}
                          {task.client && task.project && ' · '}
                          {task.project && <span className="font-semibold text-[var(--text-primary)]">{task.project}</span>}
                        </p>
                      )}
                      {!task.owningClusterId && (
                        <p className="text-[11px] text-[var(--text-secondary)]">Cluster not set</p>
                      )}

                      {/* Title opens modal immediately (0ms delay) */}
                      <h3 className="mt-1 text-[13px] font-semibold leading-snug">
                        <button
                          type="button"
                          data-pipeline-title
                          onClick={() => onEditTask(task)}
                          title="Click to inspect brief details"
                          className="mobile-tap-control sm:min-h-6 w-full text-left cursor-pointer rounded px-1 -mx-1 py-0 flex items-start text-[var(--text-primary)] hover:text-[#1d4ed8] dark:hover:text-blue-400 hover:bg-[var(--surface-subtle)] transition-colors"
                        >
                          <bdi className="min-w-0 line-clamp-2 wrap-anywhere">{task.title}</bdi>
                        </button>
                      </h3>

                      {showParentBreadcrumb && (
                        <div
                          className="mt-0.5 flex items-center gap-1 text-[11px] text-[var(--accent-ink)] font-medium truncate"
                          title={`Parent deliverable: ${task.parentTaskTitle}`}
                        >
                          <CornerDownRight className="h-2.5 w-2.5 shrink-0" />
                          <span className="truncate">{task.parentTaskTitle}</span>
                        </div>
                      )}

                    </div>

                    {/* Card Footer: Deadline, Priority Flag & Assign CTA */}
                    <div className="mt-2 pt-1.5 flex items-center justify-between gap-2">
                      <div className="flex shrink-0 items-center gap-1.5 whitespace-nowrap">
                        <span
                          title={task.dueDate ? `Target Deadline: ${formatDateOnly(task.dueDate)}` : 'No deadline set'}
                          className={`inline-flex items-center gap-1 text-[11px] leading-none tabular-nums ${
                            dueDays !== null && dueDays < 0
                              ? 'font-bold text-red-600 dark:text-red-400'
                              : dueDays !== null && dueDays === 0
                              ? 'font-semibold text-amber-700 dark:text-amber-400'
                              : 'font-medium text-[var(--text-secondary)]'
                          }`}
                        >
                          <Clock className="h-3 w-3 shrink-0" />
                          <span>{task.dueDate ? formatDateOnly(task.dueDate) : 'No deadline'}</span>
                        </span>

                        {task.priority && priorityLabel && (
                          <span
                            title={priorityLabel}
                            className={`inline-flex items-center gap-0.5 leading-none shrink-0 text-[11px] font-semibold capitalize ${
                              task.priority === 'high'
                                ? 'text-red-600 dark:text-red-400'
                                : task.priority === 'medium'
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-[var(--text-muted)]'
                            }`}
                          >
                            <Flag
                              aria-hidden="true"
                              className={`h-3 w-3 shrink-0 ${
                                task.priority === 'high'
                                  ? 'fill-red-500/20'
                                  : task.priority === 'medium'
                                  ? 'fill-amber-500/20'
                                  : ''
                              }`}
                            />
                            <span>{task.priority === 'medium' ? 'Med' : task.priority}</span>
                          </span>
                        )}
                      </div>

                      {assignee ? (
                        <button
                          type="button"
                          disabled={!canAssignTask}
                          aria-label={canAssignTask ? `Reassign ${task.title}, currently assigned to ${assignee.name}` : undefined}
                          onClick={() => openAssignment(task)}
                          title={canAssignTask ? 'Click to reassign, adjust estimate, or move to To Do' : `Assigned to ${assignee.name}`}
                          className={`mobile-tap-control sm:min-h-6 flex min-w-0 items-center gap-1 text-left text-[11px] leading-tight font-semibold transition-colors ${
                            canAssignTask
                              ? 'text-[var(--accent-ink)] hover:underline cursor-pointer'
                              : 'text-[var(--text-primary)] cursor-default'
                          }`}
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-ink)] shrink-0" />
                          <span className="min-w-0 whitespace-normal wrap-anywhere">
                            {assigneeIds.length > 1 ? `${assignee.name} +${assigneeIds.length - 1}` : assignee.name}
                          </span>
                        </button>
                      ) : canAssignTask ? (
                        <button
                          type="button"
                          onClick={() => openAssignment(task)}
                          aria-label={`Assign ${task.title}`}
                          title="Assign member and move straight into To Do"
                          className="mobile-tap-control sm:min-h-6 inline-flex items-center gap-1 rounded-[5px] px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer bg-[var(--accent-soft)] text-[var(--accent-ink-strong)] hover:bg-blue-100 dark:hover:bg-blue-500/25"
                        >
                          <UserX className="h-3 w-3" />
                          <span>Assign</span>
                        </button>
                      ) : (
                        <span
                          title="Unassigned in pipeline (view-only)"
                          className="inline-flex items-center gap-1 rounded-[5px] px-1.5 py-0.5 text-[11px] font-medium text-[var(--text-muted)]"
                        >
                          <UserX className="h-3 w-3" />
                          <span>Unassigned</span>
                        </span>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </div>
            <PipelineScrollControls rowRef={scrollRowRef} tasks={displayedTasks} />
            </>
          )}
        </div>
      )}

      {mobileMenuTask && canManagePipeline && createPortal(
        <div
          ref={mobileMenuPopRef}
          role="menu"
          aria-label={`Actions for ${mobileMenuTask.title}`}
          style={
            mobileMenuPos
              ? { top: `${mobileMenuPos.top}px`, left: `${mobileMenuPos.left}px` }
              : { top: 0, left: 0, visibility: 'hidden' }
          }
          onClick={e => e.stopPropagation()}
          className="menu-surface fixed z-50 w-44 rounded-[9px] border border-[var(--border)] p-1 text-[var(--text-primary)]"
        >
          {canAssignTask && getTaskAssigneeIds(mobileMenuTask).length > 0 && (
            <button type="button" role="menuitem" className="menu-item cursor-pointer" onClick={() => {
              setMobileMenuTask(null);
              openAssignment(mobileMenuTask, mobileMenuTriggerRef.current);
            }}>
              <UserX aria-hidden="true" className="h-3.5 w-3.5" />
              <span>Reassign</span>
            </button>
          )}
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              const target = mobileMenuTask;
              mobileMenuTriggerRef.current?.focus({ preventScroll: true });
              setMobileMenuTask(null);
              onEditTask(target);
            }}
            className="menu-item cursor-pointer"
          >
            <Edit2 className="h-3.5 w-3.5" />
            <span>Edit Brief</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              const target = mobileMenuTask;
              mobileMenuTriggerRef.current?.focus({ preventScroll: true });
              setMobileMenuTask(null);
              onDeleteTask(target);
            }}
            className="menu-item cursor-pointer text-red-600 dark:text-red-400"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Delete Brief</span>
          </button>
        </div>,
        document.body
      )}
    </section>
  );
});
