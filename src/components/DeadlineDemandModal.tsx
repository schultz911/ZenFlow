import { DialogPanel } from './ui/DialogPanel';
import { DateQuickPresets } from './ui/DateQuickPresets';
import React, { useState, useEffect, useRef } from 'react';
import { useDiscardGuard } from '../hooks/useDiscardGuard';
import { DiscardConfirmation } from './ui/DiscardConfirmation';
import { motion, AnimatePresence } from 'motion/react';
import { Calendar, X, Check, ArrowRight } from 'lucide-react';
import { Task, TaskStatus } from '../types';
import { formatLocalDateKey, formatTaskStatus } from '../utils/workload';

interface DeadlineDemandModalProps {
  isOpen: boolean;
  task: Task | null;
  targetStatus: TaskStatus | null;
  targetUserName?: string;
  onConfirm: (taskId: string, dueDate: string) => void | Promise<void>;
  onCancel: () => void;
}

export const DeadlineDemandModal: React.FC<DeadlineDemandModalProps> = ({
  isOpen,
  task,
  targetStatus,
  targetUserName,
  onConfirm,
  onCancel,
}) => {
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [dateError, setDateError] = useState(false);
  const dateInput = useRef<HTMLInputElement>(null);
  const pending = useRef(false);
  const { showDiscardConfirm, requestClose, confirmDiscard, resetDiscardConfirm } = useDiscardGuard(isOpen && Boolean(selectedDate), busy, onCancel);
  useEffect(() => { if (isOpen) { setSelectedDate(''); setError(''); setDateError(false); resetDiscardConfirm(); } }, [isOpen, task?.id, resetDiscardConfirm]);

  const todayStr = formatLocalDateKey();

  const targetLabel = targetStatus ? formatTaskStatus(targetStatus) : '';

  const selectDate = (date: string) => {
    setSelectedDate(date);
    setDateError(false);
    setError('');
  };

  const handleApply = async () => {
    if (!selectedDate || !task || pending.current) return;
    if (!dateInput.current?.validity.valid || selectedDate < formatLocalDateKey()) {
      setError('');
      setDateError(true);
      dateInput.current?.focus();
      return;
    }
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      await onConfirm(task.id, selectedDate);
    } catch {
      setError('Could not move the task. Your deadline is still here; try again.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && task && targetStatus && (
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
          <DialogPanel aria-label="Deadline required" onClose={requestClose} busy={busy}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4, transition: { duration: 0.12 } }}
            transition={{ duration: 0.16, ease: [0.2, 0.7, 0.2, 1] }}
            onClick={e => e.stopPropagation()}
            className="w-full max-w-md my-auto"
          >
            {/* Header */}
            <div className="dialog-header">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[7px] bg-amber-600/10 border border-amber-600/25 text-amber-700 dark:text-amber-400">
                  <Calendar className="h-4 w-4" />
                </div>
                <h2 className="text-sm font-bold tracking-tight text-[var(--text-primary)]">
                  Deadline Required
                </h2>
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

            {showDiscardConfirm && <DiscardConfirmation title="Discard unsaved deadline" onKeep={resetDiscardConfirm} onDiscard={confirmDiscard} />}
            <div className="p-5 space-y-4">
              {/* Task Info Summary */}
              <div className="rounded-[7px] border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2.5 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[var(--text-primary)] truncate">
                    {task.title}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold capitalize text-[var(--text-secondary)] shrink-0">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        task.cognitiveLoad === 'high'
                          ? 'bg-[var(--danger-indicator)]'
                          : task.cognitiveLoad === 'medium'
                          ? 'bg-[var(--warning-indicator)]'
                          : 'bg-[var(--success-indicator)]'
                      }`}
                    />
                    {task.cognitiveLoad} load
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
                  <span>Moving to</span>
                  <ArrowRight className="h-3 w-3 text-[var(--text-muted)]" />
                  <span className="font-semibold text-[var(--accent-ink)]">
                    {targetLabel}
                  </span>
                  {targetUserName && (
                    <span>({targetUserName})</span>
                  )}
                </div>
              </div>

              {/* Quick Preset Buttons & Date Input */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
                  <label className="field-label !mb-0" htmlFor="deadlinedemandmodal-field-1">
                    Select Due Date
                  </label>
                  <DateQuickPresets
                    value={selectedDate}
                    onSelectDate={selectDate}
                    disabled={busy}
                    includeToday
                  />
                </div>
                <input
                  ref={dateInput}
                  type="date"
                  disabled={busy}
                  min={todayStr}
                  value={selectedDate}
                  onChange={e => selectDate(e.target.value)}
                  aria-invalid={dateError || undefined}
                  aria-describedby={dateError ? 'deadline-date-error' : undefined}
                  className="field-control tabular-nums cursor-pointer"
                  id="deadlinedemandmodal-field-1"
                />
                {dateError && <p id="deadline-date-error" role="alert" className="callout callout-danger mt-2 text-xs">Choose today or a later date.</p>}
              </div>
              {error && <div role="alert" className="callout callout-danger text-xs">{error}</div>}
            </div>

            {/* Footer */}
            <div className="dialog-footer">
              <button
                type="button"
                onClick={requestClose}
                disabled={busy}
                className="button-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!selectedDate || busy}
                onClick={handleApply}
                className="button-primary"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Set Deadline &amp; Move</span>
              </button>
            </div>
          </DialogPanel>
      </motion.div>
    )}
  </AnimatePresence>
  );
};
