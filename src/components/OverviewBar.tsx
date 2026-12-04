import { MetricHelp, efficiencyHelp, loadHelp, utilizationHelp } from './MetricHelp';
import { EfficiencyDetail } from './ui/EfficiencyDetail';
import React, { useMemo, useState, useEffect, useLayoutEffect, useRef } from 'react';
import { useAuth, useBoardUi, useWorkspace } from '../context/DashboardContext';
import { getRovingMenuItems, handleRovingMenuKeyDown } from '../hooks/useAnchoredPopover';
import {
  exportWorkspaceJSON,
  quickWorkloadScore,
  calculateTeamUtilization,
  calculateTasksEfficiency,
  DAILY_UTILIZATION_TARGET_HOURS,
  getTaskAssigneeIds,
  groupTasksByAssignee,
  getEfficiencyToneClass,
} from '../utils/workload';
import {
  Search,
  Download,
  AlertTriangle,
  FileSpreadsheet,
  FileCode,
  Users,
  ChevronDown,
  Check,
  ShieldCheck,
  BarChart3,
  X,
  Loader2,
  MoreHorizontal,
  ArrowUpDown,
} from 'lucide-react';

interface OverviewBarProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onClearSearch: () => void;
  onOpenAnalytics: () => void;
  characterShortcutsEnabled: boolean;
  freePool: React.ReactNode;
  sortByPressure?: boolean;
  onToggleSortByPressure?: () => void;
}

export const OverviewBar: React.FC<OverviewBarProps> = ({
  searchQuery,
  onSearchChange,
  onClearSearch,
  onOpenAnalytics,
  characterShortcutsEnabled,
  freePool,
  sortByPressure = false,
  onToggleSortByPressure,
}) => {
  const { canSwitchBoards, isSuperadmin, canManageMembers } = useAuth();
  const { activeRoleTab, activeBoardId, setActiveBoardId } = useBoardUi();
  const {
    users,
    tasks,
    creativeDirectors,
    downloadAuditLogs,
  } = useWorkspace();
  const [localSearch, setLocalSearch] = useState(searchQuery);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement>(null);
  const exportMenuPopRef = useRef<HTMLDivElement>(null);
  const [showMobileActionsMenu, setShowMobileActionsMenu] = useState(false);
  const mobileActionsMenuRef = useRef<HTMLDivElement>(null);
  const mobileActionsMenuPopRef = useRef<HTMLDivElement>(null);
  const [isBoardDropdownOpen, setIsBoardDropdownOpen] = useState(false);
  const boardDropdownRef = useRef<HTMLDivElement>(null);
  const boardMenuPopRef = useRef<HTMLDivElement>(null);
  const pendingMenuFocusRef = useRef<{ menu: 'board' | 'mobile' | 'export'; target: 'first' | 'last' } | null>(null);
  const [mobileMetricsExpanded, setMobileMetricsExpanded] = useState(false);
  const [workbookStatus, setWorkbookStatus] = useState<'idle' | 'preparing' | 'error'>('idle');
  const isSearchPending = localSearch !== searchQuery;

  useLayoutEffect(() => {
    const pending = pendingMenuFocusRef.current;
    if (!pending) return;
    const container =
      pending.menu === 'board' && isBoardDropdownOpen
        ? boardMenuPopRef.current
        : pending.menu === 'mobile' && showMobileActionsMenu
          ? mobileActionsMenuPopRef.current
          : pending.menu === 'export' && showExportMenu
            ? exportMenuPopRef.current
            : null;
    if (!container) return;
    pendingMenuFocusRef.current = null;
    const items = getRovingMenuItems(container);
    if (items.length > 0) {
      (pending.target === 'last' ? items[items.length - 1] : items[0])?.focus();
    }
  }, [isBoardDropdownOpen, showMobileActionsMenu, showExportMenu]);

  const handleMenuTriggerKeyDown = (
    event: React.KeyboardEvent,
    menu: 'board' | 'mobile' | 'export',
    isOpen: boolean,
    setOpen: React.Dispatch<React.SetStateAction<boolean>>,
    menuEl: HTMLElement | null
  ) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const target = event.key === 'ArrowUp' ? 'last' : 'first';
    if (!isOpen) {
      pendingMenuFocusRef.current = { menu, target };
      setOpen(true);
    } else if (menuEl) {
      const items = getRovingMenuItems(menuEl);
      if (items.length > 0) {
        (target === 'last' ? items[items.length - 1] : items[0])?.focus();
      }
    }
  };

  const closeActionsMenu = (menu: 'mobile' | 'export') => {
    if (menu === 'mobile') {
      setShowMobileActionsMenu(false);
      document.getElementById('mobile-actions-menu-btn')?.focus({ preventScroll: true });
    } else {
      setShowExportMenu(false);
      document.getElementById('export-workspace-btn')?.focus({ preventScroll: true });
    }
  };

  const selectBoard = (boardId: string) => {
    setActiveBoardId(boardId);
    setIsBoardDropdownOpen(false);
    document.getElementById('board-selector-btn')?.focus({ preventScroll: true });
  };

  const exportWorkbook = async (menu: 'mobile' | 'export') => {
    closeActionsMenu(menu);
    setWorkbookStatus('preparing');
    try {
      const { downloadWorkspaceWorkbook } = await import('../utils/workspaceReport');
      await downloadWorkspaceWorkbook(tasks, users);
      setWorkbookStatus('idle');
    } catch {
      setWorkbookStatus('error');
    }
  };

  const renderExportItems = (menu: 'mobile' | 'export') => (
    <>
      <button type="button" role="menuitem" tabIndex={menu === 'export' ? -1 : undefined} className="menu-item" disabled={workbookStatus === 'preparing'} onClick={() => void exportWorkbook(menu)}>
        <FileSpreadsheet aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
        <span>Export Excel report</span>
      </button>
      <button type="button" role="menuitem" tabIndex={menu === 'export' ? -1 : undefined} className="menu-item" onClick={() => {
        exportWorkspaceJSON(tasks, users);
        closeActionsMenu(menu);
      }}>
        <FileCode aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[var(--accent-ink)]" />
        <span>Export workspace backup (JSON)</span>
      </button>
      {canManageMembers && (
        <button id={menu === 'export' ? 'export-audit-ndjson-btn' : undefined} type="button" role="menuitem" tabIndex={menu === 'export' ? -1 : undefined} className="menu-item" onClick={() => {
          downloadAuditLogs();
          closeActionsMenu(menu);
        }}>
          <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>Download audit stream (NDJSON)</span>
        </button>
      )}
    </>
  );

  useEffect(() => {
    const dismiss = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (showExportMenu) { setShowExportMenu(false); document.getElementById('export-workspace-btn')?.focus(); }
      if (showMobileActionsMenu) { setShowMobileActionsMenu(false); document.getElementById('mobile-actions-menu-btn')?.focus(); }
      if (isBoardDropdownOpen) { setIsBoardDropdownOpen(false); document.getElementById('board-selector-btn')?.focus(); }
    };
    document.addEventListener('keydown', dismiss);
    return () => document.removeEventListener('keydown', dismiss);
  }, [showExportMenu, showMobileActionsMenu, isBoardDropdownOpen]);

  useEffect(() => {
    if (!isBoardDropdownOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (boardDropdownRef.current && !boardDropdownRef.current.contains(e.target as Node)) {
        setIsBoardDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isBoardDropdownOpen]);

  const currentBoardLabel = useMemo(() => {
    if (activeBoardId === 'all') return 'All Clusters';
    const cd = creativeDirectors.find(c => c.id === activeBoardId);
    return cd ? `${cd.name}'s Team` : 'Team Board';
  }, [activeBoardId, creativeDirectors]);

  useEffect(() => {
    if (!showExportMenu && !showMobileActionsMenu) return;
    const handleOutside = (e: MouseEvent) => {
      if (showExportMenu && exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setShowExportMenu(false);
      }
      if (showMobileActionsMenu && mobileActionsMenuRef.current && !mobileActionsMenuRef.current.contains(e.target as Node)) {
        setShowMobileActionsMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [showExportMenu, showMobileActionsMenu]);

  useEffect(() => {
    setLocalSearch(searchQuery);
  }, [searchQuery]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (localSearch !== searchQuery) {
        onSearchChange(localSearch);
      }
    }, 150);
    return () => clearTimeout(timer);
  }, [localSearch, onSearchChange, searchQuery]);

  const displayedUsers = useMemo(() => {
    let boardUsers = users;
    if (activeBoardId !== 'all') {
      boardUsers = users.filter(u => u.id === activeBoardId || u.creativeDirectorId === activeBoardId);
    }
    return boardUsers.filter(u =>
      activeRoleTab === 'all'
        ? (u.role === 'content' || u.role === 'design')
        : u.role === activeRoleTab
    );
  }, [users, activeRoleTab, activeBoardId]);

  const { avgWorkload, overloadedMembersCount } = useMemo(() => {
    if (displayedUsers.length === 0) return { avgWorkload: 0, overloadedMembersCount: 0 };
    const tasksByUser = groupTasksByAssignee(tasks);

    let overloaded = 0;
    const totalScores = displayedUsers.map(u => {
      const uTasks = tasksByUser.get(u.id) || [];
      const score = quickWorkloadScore(uTasks);
      if (score >= 12.0) overloaded++;
      return score;
    });

    const avg = Math.round((totalScores.reduce((a, b) => a + b, 0) / totalScores.length) * 10) / 10;
    return { avgWorkload: avg, overloadedMembersCount: overloaded };
  }, [displayedUsers, tasks]);

  const teamTasks = useMemo(() => {
    const displayedUserIds = new Set(displayedUsers.map(u => u.id));
    return tasks.filter(t => getTaskAssigneeIds(t).some(id => displayedUserIds.has(id)));
  }, [displayedUsers, tasks]);

  const { inProgressCount, todoCount } = useMemo(() => {
    let inProgress = 0;
    let todo = 0;
    for (const t of teamTasks) {
      if (t.status === 'in_progress') inProgress++;
      else if (t.status === 'todo') todo++;
    }
    return { inProgressCount: inProgress, todoCount: todo };
  }, [teamTasks]);

  const teamUtilization = useMemo(() => {
    return calculateTeamUtilization(displayedUsers, tasks);
  }, [displayedUsers, tasks]);

  const teamEfficiency = useMemo(() => calculateTasksEfficiency(teamTasks, {
    memberIds: new Set(displayedUsers.map(user => user.id)),
  }), [displayedUsers, teamTasks]);

  return (
    <div className="mb-3 space-y-2.5">
      {/* Pure Typographic Single-Frame Ruled Swiss KPI Ledger */}
      <section id="workspace-overview" tabIndex={-1} className="ledger-frame" aria-label="Team overview">
        <div className="ledger-band flex flex-col gap-1.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between px-4 py-1.5 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-2.5 min-w-0">
              <h1 className="text-lg font-bold tracking-tight text-[var(--text-primary)] whitespace-nowrap">
                {activeRoleTab === 'all' ? 'All Teams' : activeRoleTab === 'content' ? 'Content' : 'Design'}
              </h1>
              <span className="text-xs font-medium text-[var(--text-secondary)] tabular-nums whitespace-nowrap">
                {displayedUsers.length} {displayedUsers.length === 1 ? 'member' : 'members'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setMobileMetricsExpanded(prev => !prev)}
              aria-expanded={mobileMetricsExpanded}
              className="sm:hidden mobile-tap-control inline-flex items-center gap-1 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs font-semibold text-[var(--text-secondary)] tabular-nums cursor-pointer min-w-0 text-left"
            >
              <span>
                {teamUtilization.utilizationPercent}% assigned {DAILY_UTILIZATION_TARGET_HOURS}h+ today · {avgWorkload} avg load points
              </span>
              <ChevronDown className={`h-3.5 w-3.5 transition-transform ${mobileMetricsExpanded ? 'rotate-180' : ''}`} />
            </button>
          </div>

          {overloadedMembersCount > 0 && (
            <div className="hidden sm:flex items-center gap-2 flex-wrap">
              <button
                type="button"
                aria-pressed={sortByPressure}
                aria-label={
                  sortByPressure
                    ? `${overloadedMembersCount} ${overloadedMembersCount === 1 ? 'member' : 'members'} at 12 points or more · Sorted`
                    : `${overloadedMembersCount} ${overloadedMembersCount === 1 ? 'member' : 'members'} at 12 points or more · Sort overloaded first`
                }
                onClick={onToggleSortByPressure}
                title={
                  sortByPressure
                    ? 'Overloaded members sorted first — click to restore default board order'
                    : 'Sort member lanes by workload pressure'
                }
                className={`inline-flex min-h-6 items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2 text-xs font-semibold text-[var(--text-secondary)] cursor-pointer hover:bg-[var(--surface-muted)] ${
                  sortByPressure ? 'ring-2 ring-blue-500/35 ring-offset-1 ring-offset-[var(--surface-muted)]' : ''
                }`}
              >
                <AlertTriangle aria-hidden="true" className="h-3 w-3 shrink-0" />
                <span className="hidden sm:inline">
                  {overloadedMembersCount} {overloadedMembersCount === 1 ? 'member at' : 'members at'} 12 points or more
                </span>
                <span className="sm:hidden">
                  {overloadedMembersCount} at least 12 points
                </span>
                <span aria-hidden="true" className="opacity-75">·</span>
                <ArrowUpDown aria-hidden="true" className="h-3 w-3 shrink-0" />
                <span className="hidden sm:inline">{sortByPressure ? 'Sorted' : 'Sort overloaded first'}</span>
                <span className="sm:hidden">{sortByPressure ? 'Sorted' : 'Sort'}</span>
              </button>
            </div>
          )}
        </div>

        <div className={`${mobileMetricsExpanded ? 'grid' : 'hidden sm:grid'} ledger-kpi-grid`}>
          <div className="metric-card col-span-3 sm:col-span-1 border-b lg:border-b-0 border-r border-[var(--border-subtle)]">
            <div className="flex items-center gap-2"><p className="metric-label whitespace-nowrap">Utilization</p><MetricHelp label="About utilization" detail={utilizationHelp} /></div>
            <p className={`metric-value mt-1 ${teamUtilization.utilizationPercent === 0 ? 'text-[var(--text-primary)]' : 'text-emerald-700 dark:text-emerald-400'}`}>
              {teamUtilization.utilizationPercent}
              <span className="text-sm font-semibold tracking-normal">%</span>
            </p>
            <p className="metric-detail">
              {teamUtilization.utilizedCount} of {teamUtilization.totalCount} assigned {DAILY_UTILIZATION_TARGET_HOURS}h+ today
            </p>
          </div>

          <div className="metric-card col-span-3 sm:col-span-1 border-b lg:border-b-0 sm:border-r border-[var(--border-subtle)]">
            <div className="flex items-center gap-2"><p className="metric-label whitespace-nowrap">Efficiency</p><MetricHelp label="About efficiency" detail={efficiencyHelp} /></div>
            <p className={`metric-value mt-1 ${getEfficiencyToneClass(teamEfficiency.efficiencyPercent)}`}>
              {teamEfficiency.efficiencyPercent !== null ? (
                <>
                  {Math.round(teamEfficiency.efficiencyPercent)}
                  <span className="text-sm font-semibold tracking-normal">%</span>
                </>
              ) : (
                '—'
              )}
            </p>
            <p className="metric-detail">
              {teamEfficiency.efficiencyPercent !== null ? (
                <EfficiencyDetail estimatedHours={teamEfficiency.estimatedHours} billableHours={teamEfficiency.billableHours} />
              ) : (
                'No measured work'
              )}
            </p>
          </div>

          <div className="metric-card col-span-2 sm:col-span-1 sm:border-b lg:border-b-0 border-r border-[var(--border-subtle)]">
            <div className="flex items-center gap-2"><p className="metric-label whitespace-nowrap">Avg load</p><MetricHelp label="About load points" detail={loadHelp} /></div>
            <p
              className={`metric-value mt-1 ${
                avgWorkload >= 12
                  ? 'text-red-600 dark:text-red-400'
                  : avgWorkload >= 8
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-[var(--text-primary)]'
              }`}
            >
              {avgWorkload}
              <span className="text-xs font-medium tracking-normal text-[var(--text-secondary)]"> points</span>
            </p>
            <p className="metric-detail">Cap 12 points</p>
          </div>

          <div className="metric-card col-span-2 sm:col-span-1 border-r border-[var(--border-subtle)]">
            <p className="metric-label whitespace-nowrap">In progress</p>
            <p className="metric-value mt-1 text-[var(--text-primary)]">{inProgressCount}</p>
            <p className="metric-detail">{teamTasks.length} assigned</p>
          </div>

          <div className="metric-card col-span-2 sm:col-span-2 lg:col-span-1">
            <p className="metric-label whitespace-nowrap">To do</p>
            <p className="metric-value mt-1 text-[var(--text-primary)]">{todoCount}</p>
            <p className="metric-detail">Ready</p>
          </div>
        </div>
        {freePool}
      </section>

      {/* Compact Toolbar: Search + Team Board + Free Pool + Analytics + Export */}
      <div className="flex items-center justify-between gap-2 sm:gap-2.5 flex-wrap">
        <div role="search" aria-label="Workspace search" className="relative flex-1 min-w-[200px] sm:flex-none sm:w-80">
          <div className="pointer-events-none absolute inset-y-0 start-0 flex items-center ps-3 text-[var(--text-muted)]">
            {isSearchPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent-ink)]" />
            ) : (
              <Search className="h-3.5 w-3.5" />
            )}
          </div>
          <input
            id="task-search-input"
            aria-label="Search tasks, members, clients, and projects"
            aria-keyshortcuts={characterShortcutsEnabled ? '/' : undefined}
            type="search"
            value={localSearch}
            onChange={e => setLocalSearch(e.target.value)}
            placeholder="Search tasks, members, clients…"
            title="Search tasks, members, clients, and projects"
            className="mobile-tap-control w-full rounded-[7px] border border-[var(--field-border)] bg-[var(--surface)] py-1.5 ps-9 pe-9 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none transition-colors"
          />
          {localSearch && (
            <button
              type="button"
              aria-label="Clear workspace search"
              onClick={() => {
                setLocalSearch('');
                onClearSearch();
              }}
              className="mobile-tap-control absolute inset-y-0 end-0 flex items-center justify-center w-9 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex w-auto flex-wrap items-center gap-2">
          {canSwitchBoards && (
            <div
              className="relative"
              ref={boardDropdownRef}
              onBlur={event => {
                if (isBoardDropdownOpen && !event.currentTarget.contains(event.relatedTarget)) setIsBoardDropdownOpen(false);
              }}
            >
              <button
                id="board-selector-btn"
                type="button"
                aria-haspopup="menu"
                aria-expanded={isBoardDropdownOpen}
                aria-controls={isBoardDropdownOpen ? 'board-selector-menu' : undefined}
                title="Switch active Creative Director board scope"
                onClick={e => {
                  if (!isBoardDropdownOpen && e.detail === 0) {
                    pendingMenuFocusRef.current = { menu: 'board', target: 'first' };
                  }
                  setIsBoardDropdownOpen(prev => !prev);
                }}
                onKeyDown={e => handleMenuTriggerKeyDown(e, 'board', isBoardDropdownOpen, setIsBoardDropdownOpen, boardMenuPopRef.current)}
                className="button-secondary mobile-tap-control"
              >
                <Users className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                <span className="max-w-[140px] truncate">{currentBoardLabel}</span>
                <ChevronDown className="h-3 w-3 text-[var(--text-muted)]" />
              </button>

              {isBoardDropdownOpen && (
                <div
                  ref={boardMenuPopRef}
                  id="board-selector-menu"
                  role="menu"
                  aria-label="Select Team Board"
                  onKeyDown={event => {
                    if (event.key === 'Tab' && event.shiftKey) {
                      event.preventDefault();
                      setIsBoardDropdownOpen(false);
                      document.getElementById('board-selector-btn')?.focus({ preventScroll: true });
                      return;
                    }
                    handleRovingMenuKeyDown(event.nativeEvent, event.currentTarget);
                  }}
                  className="menu-surface absolute start-0 mt-1.5 w-56 rounded-[9px] border border-[var(--border)] py-1 z-30"
                >
                  <div className="px-3 py-1.5 text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider border-b border-[var(--border-subtle)]">
                    Select Team Board
                  </div>
                  {isSuperadmin && (
                    <button
                      type="button"
                      role="menuitemradio"
                      tabIndex={-1}
                      aria-checked={activeBoardId === 'all'}
                      onClick={() => selectBoard('all')}
                      className={`w-full flex items-center justify-between px-3 py-1.5 text-xs text-start hover:bg-[var(--surface-subtle)] cursor-pointer ${
                        activeBoardId === 'all'
                          ? 'text-[var(--accent-ink)] font-semibold'
                          : 'text-[var(--text-primary)]'
                      }`}
                    >
                      <span>All Clusters (Superadmin)</span>
                      {activeBoardId === 'all' && <Check aria-hidden="true" className="h-3.5 w-3.5 text-[var(--accent-ink)]" />}
                    </button>
                  )}
                  {creativeDirectors.map(cd => (
                    <button
                      key={cd.id}
                      type="button"
                      role="menuitemradio"
                      tabIndex={-1}
                      aria-checked={activeBoardId === cd.id}
                      onClick={() => selectBoard(cd.id)}
                      className={`w-full flex items-center justify-between px-3 py-1.5 text-xs text-start hover:bg-[var(--surface-subtle)] cursor-pointer ${
                        activeBoardId === cd.id
                          ? 'text-[var(--accent-ink)] font-semibold'
                          : 'text-[var(--text-primary)]'
                      }`}
                    >
                      <span className="min-w-0 wrap-anywhere">{cd.name}&apos;s Team</span>
                      {activeBoardId === cd.id && <Check aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[var(--accent-ink)]" />}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="relative ml-auto sm:hidden" ref={mobileActionsMenuRef}>
            <button
              id="mobile-actions-menu-btn"
              type="button"
              aria-haspopup="menu"
              aria-expanded={showMobileActionsMenu}
              aria-controls={showMobileActionsMenu ? 'mobile-actions-menu' : undefined}
              aria-label="More analytics and export actions"
              title="Analytics and export actions"
              onClick={e => {
                if (!showMobileActionsMenu && e.detail === 0) {
                  pendingMenuFocusRef.current = { menu: 'mobile', target: 'first' };
                }
                setShowMobileActionsMenu(prev => !prev);
              }}
              onKeyDown={e => handleMenuTriggerKeyDown(e, 'mobile', showMobileActionsMenu, setShowMobileActionsMenu, mobileActionsMenuPopRef.current)}
              className="button-secondary mobile-tap-control"
            >
              <MoreHorizontal className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
              <span>More</span>
            </button>

            {showMobileActionsMenu && (
              <div
                ref={mobileActionsMenuPopRef}
                id="mobile-actions-menu"
                role="menu"
                aria-label="Analytics and export actions"
                onKeyDown={e => handleRovingMenuKeyDown(e.nativeEvent, e.currentTarget)}
                className="menu-surface absolute right-0 mt-1.5 w-56 max-w-[calc(100vw-2rem)] rounded-[9px] border border-[var(--border)] p-1 z-30"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    closeActionsMenu('mobile');
                    onOpenAnalytics();
                  }}
                  className="menu-item cursor-pointer"
                >
                  <BarChart3 className="h-3.5 w-3.5 text-[var(--accent-ink)]" />
                  <span>View Analytics</span>
                </button>
                <div role="separator" className="my-1 border-t border-[var(--border-subtle)]" />
                {renderExportItems('mobile')}
              </div>
            )}
          </div>

          <button
            id="view-analytics-btn"
            type="button"
            onClick={onOpenAnalytics}
            aria-keyshortcuts={characterShortcutsEnabled ? 'A' : undefined}
            className="hidden sm:inline-flex button-secondary mobile-tap-control"
          >
            <BarChart3 className="h-3.5 w-3.5 text-[var(--accent-ink)]" />
            <span>View Analytics</span>
          </button>

          <div
            className="relative hidden sm:block"
            ref={exportMenuRef}
            onBlur={event => {
              if (showExportMenu && !event.currentTarget.contains(event.relatedTarget)) setShowExportMenu(false);
            }}
          >
            <button
              id="export-workspace-btn"
              type="button"
              aria-haspopup="menu"
              aria-expanded={showExportMenu}
              aria-controls={showExportMenu ? 'export-workspace-menu' : undefined}
              onClick={() => {
                if (!showExportMenu) {
                  pendingMenuFocusRef.current = { menu: 'export', target: 'first' };
                }
                setShowExportMenu(prev => !prev);
              }}
              onKeyDown={e => handleMenuTriggerKeyDown(e, 'export', showExportMenu, setShowExportMenu, exportMenuPopRef.current)}
              title="Export workspace or audit reports"
              className="button-secondary mobile-tap-control"
            >
              <Download className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
              <span>Export Report</span>
            </button>

            {showExportMenu && (
              <div
                ref={exportMenuPopRef}
                id="export-workspace-menu"
                role="menu"
                aria-label="Export options"
                onKeyDown={event => {
                  if (event.key === 'Tab' && event.shiftKey) {
                    event.preventDefault();
                    closeActionsMenu('export');
                    return;
                  }
                  handleRovingMenuKeyDown(event.nativeEvent, event.currentTarget);
                }}
                className="menu-surface absolute right-0 mt-1.5 w-52 rounded-[9px] border border-[var(--border)] p-1 z-20"
              >
                {renderExportItems('export')}
              </div>
            )}
          </div>
        </div>
      </div>
      <div role="status" className={workbookStatus === 'idle' ? 'sr-only' : 'text-xs text-[var(--text-secondary)]'}>
        {workbookStatus === 'preparing' ? 'Preparing Excel report…' : workbookStatus === 'error' ? 'Could not prepare the Excel report. Open export options to try again.' : ''}
      </div>
    </div>
  );
};
