import React, { useState, useEffect, useRef } from 'react';
import { useDiscardGuard } from '../hooks/useDiscardGuard';
import { DiscardConfirmation } from './ui/DiscardConfirmation';
import { motion, AnimatePresence } from 'motion/react';
import { Task, CognitiveLoad, User } from '../types';
import { X, Calendar, Clock, ArrowRight, AlertCircle } from 'lucide-react';
import { DialogPanel } from './ui/DialogPanel';
import { DateQuickPresets } from './ui/DateQuickPresets';
import { CognitiveLoadSelector } from './ui/CognitiveLoadSelector';

interface PipelineMovePromptModalProps {
  isOpen: boolean;
  onClose: () => void;
  task: Task | null;
  targetUser: User | null;
  onConfirm: (data: {
    startDate: string;
    estimatedHours: number;
    cognitiveLoad: CognitiveLoad;
    dueDate?: string;
  }) => void | Promise<void>;
}

function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export const PipelineMovePromptModal: React.FC<PipelineMovePromptModalProps> = ({
  isOpen,
  onClose,
  task,
  targetUser,
  onConfirm,
}) => {
  const [estimatedHours, setEstimatedHours] = useState<string>('2');
  const [cognitiveLoad, setCognitiveLoad] = useState<CognitiveLoad>('medium');
  const [dueDate, setDueDate] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const initialDraft = useRef('');
  const initializedTask = useRef<string | null>(null);
  const { showDiscardConfirm, requestClose, confirmDiscard, resetDiscardConfirm } = useDiscardGuard(
    isOpen && Boolean(initialDraft.current) && JSON.stringify({ estimatedHours, cognitiveLoad, dueDate }) !== initialDraft.current, busy, onClose,
  );

  const todayDate = getTodayIsoDate();

  useEffect(() => {
    if (!isOpen || !task) {
      initializedTask.current = null;
      setError('');
      return;
    }
    if (initializedTask.current === task.id) return;
    initializedTask.current = task.id;
    initialDraft.current = JSON.stringify({ estimatedHours: task.estimatedHours !== undefined && task.estimatedHours > 0 ? String(task.estimatedHours) : '2', cognitiveLoad: task.cognitiveLoad || 'medium', dueDate: task.dueDate || '' });
    resetDiscardConfirm();
    setEstimatedHours(
      task.estimatedHours !== undefined && task.estimatedHours > 0
        ? String(task.estimatedHours)
        : '2'
    );
    setCognitiveLoad(task.cognitiveLoad || 'medium');
    setDueDate(task.dueDate || '');
    setError('');
  }, [isOpen, task]);

  const startDate = task?.startDate || todayDate;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pending.current) return;
    const parsedHours = Number(estimatedHours);
    if (!Number.isFinite(parsedHours) || parsedHours <= 0) {
      setError('Estimated time must be greater than 0 hours.');
      return;
    }
    if (!dueDate) {
      setError('A deadline is required to schedule this task on a member board.');
      return;
    }
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      await onConfirm({ startDate, estimatedHours: parsedHours, cognitiveLoad, dueDate });
    } catch {
      setError('Could not assign the task. Your details are still here; try again.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && task && targetUser && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="dialog-backdrop fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto"
          onClick={e => {
            if (e.target === e.currentTarget) requestClose();
          }}
        >
          <DialogPanel
            aria-label="Assign pipeline task"
            onClose={requestClose}
            busy={busy}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4, transition: { duration: 0.12 } }}
            transition={{ duration: 0.16, ease: [0.2, 0.7, 0.2, 1] }}
            onClick={e => e.stopPropagation()}
            className="w-full max-w-md my-auto overflow-hidden"
          >
            <div className="dialog-header">
              <div className="min-w-0">
                <h2 className="text-sm font-bold tracking-tight text-[var(--text-primary)]">
                  Assign Pipeline Task
                </h2>
                <p className="text-[11px] text-[var(--text-secondary)] truncate mt-0.5">
                  {task.title}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close dialog"
                onClick={requestClose}
                className="icon-button shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              {showDiscardConfirm && <DiscardConfirmation title="Discard unsaved assignment" onKeep={resetDiscardConfirm} onDiscard={confirmDiscard} />}
              <div className="p-5 space-y-4">
                <div className="rounded-[7px] border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-[var(--text-secondary)] shrink-0">Assignee:</span>
                    <span className="font-semibold text-[var(--text-primary)] truncate">{targetUser.name}</span>
                    {targetUser.role && (
                      <span className="ledger-badge uppercase shrink-0">
                        {targetUser.role}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold text-[11px] tabular-nums shrink-0">
                    <Calendar className="h-3 w-3" />
                    <span>Start {startDate}</span>
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="field-label flex items-center gap-1.5" htmlFor="pipeline-move-hours">
                      <Clock className="h-3 w-3 text-[var(--text-muted)]" />
                      <span>
                        Estimated Time (hrs) <span className="text-red-600 dark:text-red-400">*</span>
                      </span>
                    </label>
                    <input
                      id="pipeline-move-hours"
                      type="number"
                      disabled={busy}
                      min="0.25"
                      step="0.25"
                      value={estimatedHours}
                      onChange={e => {
                        setEstimatedHours(e.target.value);
                        setError('');
                      }}
                      autoFocus
                      className="field-control tabular-nums"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
                      <label className="field-label !mb-0 flex items-center gap-1.5" htmlFor="pipeline-move-deadline">
                        <Calendar className="h-3 w-3 text-[var(--text-muted)]" />
                        <span>
                          Deadline <span className="text-red-600 dark:text-red-400">*</span>
                        </span>
                      </label>
                      <DateQuickPresets
                        value={dueDate}
                        onSelectDate={next => {
                          setDueDate(next);
                          setError('');
                        }}
                        includeToday
                        disabled={busy}
                      />
                    </div>
                    <input
                      id="pipeline-move-deadline"
                      type="date"
                      disabled={busy}
                      value={dueDate}
                      onChange={e => {
                        setDueDate(e.target.value);
                        setError('');
                      }}
                      className="field-control tabular-nums cursor-pointer"
                    />
                  </div>
                </div>

                <CognitiveLoadSelector
                  value={cognitiveLoad}
                  onChange={setCognitiveLoad}
                  role={targetUser.role}
                  required
                  disabled={busy}
                />

                {error && (
                  <div role="alert" className="callout callout-danger flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}
              </div>

              <div className="dialog-footer">
                <button type="button" onClick={requestClose} disabled={busy} className="button-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={busy} className="button-primary">
                  <span>Assign &amp; Start</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </form>
          </DialogPanel>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
