import React, { useMemo, useState, useRef, useEffect } from 'react';
import { Task, User, RoleFilter } from '../types';
import { getDaysRemaining, getTaskAssigneeIds } from '../utils/workload';
import { AlertTriangle, Clock, Pause, Play } from 'lucide-react';

interface MarqueeRibbonProps {
  tasks: Task[];
  users: User[];
  activeRoleTab?: RoleFilter;
  activeBoardId?: string;
  onTaskClick: (task: Task) => void;
  className?: string;
}

export const MarqueeRibbon: React.FC<MarqueeRibbonProps> = React.memo(({
  tasks,
  users,
  activeRoleTab = 'all',
  activeBoardId = 'all',
  onTaskClick,
  className = '',
}) => {
  const userMap = useMemo(() => new Map(users.map(u => [u.id, u])), [users]);
  const containerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [shouldScroll, setShouldScroll] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [showMobileTasks, setShowMobileTasks] = useState(false);

  const { urgentTasks, overdueCount, dueTodayCount } = useMemo(() => {
    const filtered: Array<Task & { days: number }> = [];
    let overdue = 0;
    for (const t of tasks) {
      if (!t || t.status === 'done' || t.status === 'archived' || t.status === 'pipeline' || t.status === 'in_review') continue;
      const assignees = getTaskAssigneeIds(t);
      const taskTeam = t.team || (assignees[0] ? userMap.get(assignees[0])?.role : undefined);
      if (activeRoleTab !== 'all' && taskTeam && taskTeam !== activeRoleTab) continue;
      if (activeBoardId !== 'all') {
        const matchesBoard = assignees.some(uid => {
          const u = userMap.get(uid);
          return u && (u.id === activeBoardId || u.creativeDirectorId === activeBoardId);
        });
        if (!matchesBoard) continue;
      }
      const days = getDaysRemaining(t.dueDate);
      if (days !== null && days <= 0) {
        filtered.push({ ...t, days });
        if (days < 0) overdue++;
      }
    }
    filtered.sort((a, b) => a.days - b.days);
    return { urgentTasks: filtered, overdueCount: overdue, dueTodayCount: filtered.length - overdue };
  }, [tasks, activeRoleTab, activeBoardId, userMap]);

  useEffect(() => {
    const checkOverflow = () => {
      if (!containerRef.current || !contentRef.current) return;
      if (window.matchMedia('(max-width: 639px)').matches) {
        setShouldScroll(false);
        return;
      }
      const containerWidth = containerRef.current.clientWidth;
      const first = contentRef.current.firstElementChild as HTMLElement | null;
      const duplicate = contentRef.current.children[urgentTasks.length] as HTMLElement | undefined;
      const uniqueWidth = first && duplicate?.offsetWidth
        ? duplicate.offsetLeft - first.offsetLeft
        : contentRef.current.scrollWidth;
      setShouldScroll(uniqueWidth > containerWidth + 8);
    };

    checkOverflow();

    const ro = new ResizeObserver(() => {
      checkOverflow();
    });

    if (containerRef.current) ro.observe(containerRef.current);
    if (contentRef.current) ro.observe(contentRef.current);

    return () => ro.disconnect();
  }, [urgentTasks, shouldScroll]);

  if (urgentTasks.length === 0) {
    return null;
  }

  const displayList = shouldScroll ? [...urgentTasks, ...urgentTasks] : urgentTasks;

  return (
    <section aria-label="Urgent deadlines" className={`xl:sticky xl:top-[var(--header-height)] z-20 w-full bg-[var(--canvas)]/96 backdrop-blur-md border-b border-[var(--border-subtle)] ${className}`}>
      <div className="marquee-ribbon-layout mx-auto max-w-[1400px] py-1.5 [--ribbon-gutter:1rem] sm:[--ribbon-gutter:1.5rem] lg:[--ribbon-gutter:2rem]">
        <div
          id="due-tasks-marquee-ribbon"
          className="flex flex-col items-stretch sm:flex-row sm:items-center gap-2 sm:gap-3 rounded-[10px] border border-red-200 dark:border-red-500/35 bg-[#fef2f2] dark:bg-[#231418] px-2.5 sm:px-3 py-1 sm:py-1.5 text-xs overflow-hidden"
        >
          <div className="ledger-alert-badge self-start shrink-0 z-10 select-none">
            <AlertTriangle aria-hidden="true" className="h-3 w-3 shrink-0" />
            <span className="uppercase tracking-wider">
              {overdueCount > 0 && dueTodayCount > 0
                ? `${overdueCount} Overdue · ${dueTodayCount} Today`
                : overdueCount > 0
                  ? `${overdueCount} Overdue`
                  : `${dueTodayCount} Due Today`}
            </span>
          </div>

          <button type="button" className="sm:hidden min-h-[44px] text-left text-xs font-semibold" aria-expanded={showMobileTasks} aria-controls="urgent-task-list" onClick={() => setShowMobileTasks(value => !value)}>
            {showMobileTasks ? 'Hide urgent tasks' : 'View urgent tasks'}
          </button>
          <div id="urgent-task-list" ref={containerRef} className={`min-w-0 flex-1 overflow-x-auto relative ${showMobileTasks ? 'block' : 'hidden sm:block'}`}>
            <div
              ref={contentRef}
              data-paused={isPaused ? 'true' : undefined}
              onFocus={event => {
                const strip = containerRef.current;
                if (!strip || !event.target.matches('button:focus-visible')) return;
                const viewport = strip.getBoundingClientRect();
                const button = event.target.getBoundingClientRect();
                if (button.left < viewport.left + 3 || button.width > viewport.width) {
                  strip.scrollLeft += button.left - viewport.left - 3;
                } else if (button.right > viewport.right - 3) {
                  strip.scrollLeft += button.right - viewport.right + 3;
                }
              }}
              onBlur={event => {
                if (!event.currentTarget.contains(event.relatedTarget) && containerRef.current) {
                  containerRef.current.scrollLeft = 0;
                }
              }}
              className={`${
                shouldScroll
                  ? 'animate-marquee items-center divide-x divide-red-200/80 dark:divide-red-500/25'
                  : 'flex items-center divide-x divide-red-200/80 dark:divide-red-500/25 overflow-x-auto no-scrollbar'
              }`}
            >
              {displayList.map((task, idx) => {
                const isClone = shouldScroll && idx >= urgentTasks.length;
                const firstUid = getTaskAssigneeIds(task)[0];
                const user = firstUid ? userMap.get(firstUid) : undefined;
                const isOverdue = task.days < 0;

                return (
                  <button
                    key={`${task.id}-${idx}`}
                    type="button"
                    aria-hidden={isClone || undefined}
                    tabIndex={isClone ? -1 : undefined}
                    onMouseDown={isClone ? event => event.preventDefault() : undefined}
                    onClick={() => onTaskClick(task)}
                    title={`Click to inspect or reschedule "${task.title}" (Assigned to ${user?.name || 'Unassigned'})`}
                    className="mobile-tap-control flex items-center gap-1.5 px-2.5 first:pl-0.5 py-1.5 sm:py-0.5 sm:min-h-0 text-left transition-colors cursor-pointer shrink-0 group max-w-none"
                  >
                    <span className="font-semibold text-[var(--text-primary)] whitespace-nowrap text-[11px]">
                      {user?.name || 'Unassigned'}
                    </span>
                    <span aria-hidden="true" className="text-[var(--text-secondary)] text-[11px] shrink-0">·</span>
                    <span className="text-[var(--text-secondary)] max-w-[200px] sm:max-w-[220px] truncate text-[11px] group-hover:text-[#1d4ed8] dark:group-hover:text-blue-400 transition-colors">
                      {task.title}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 tabular-nums text-[11px] font-semibold shrink-0 whitespace-nowrap ${
                        isOverdue
                          ? 'text-red-700 dark:text-red-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      <Clock aria-hidden="true" className="h-2.5 w-2.5 shrink-0" />
                      <span>{isOverdue ? `${Math.abs(task.days)}d late` : 'Today'}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {shouldScroll && (
            <button
              type="button"
              onClick={() => setIsPaused(prev => !prev)}
              aria-pressed={isPaused}
              aria-label={isPaused ? 'Resume urgent tasks ticker' : 'Pause urgent tasks ticker'}
              title={isPaused ? 'Resume ticker' : 'Pause ticker'}
              className="hidden sm:inline-flex items-center justify-center h-6 w-6 shrink-0 rounded-[5px] border border-red-200 dark:border-red-500/35 bg-[var(--surface)]/80 text-red-700 dark:text-red-300 hover:bg-[var(--surface)] transition-colors cursor-pointer"
            >
              {isPaused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
            </button>
          )}
        </div>
      </div>
    </section>
  );
});

MarqueeRibbon.displayName = 'MarqueeRibbon';
