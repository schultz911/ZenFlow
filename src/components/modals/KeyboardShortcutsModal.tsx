import React from 'react';
import { AnimatePresence } from 'motion/react';
import { Keyboard, X } from 'lucide-react';
import { DialogPanel } from '../ui/DialogPanel';

interface KeyboardShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
  characterShortcutsEnabled: boolean;
  onToggleCharacterShortcuts: (enabled: boolean) => void;
  canCreatePipelineTask: boolean;
}

export const KeyboardShortcutsModal: React.FC<KeyboardShortcutsModalProps> = ({
  isOpen,
  onClose,
  characterShortcutsEnabled,
  onToggleCharacterShortcuts,
  canCreatePipelineTask,
}) => (
  <AnimatePresence>
    {isOpen && (
      <div
        className="dialog-backdrop fixed inset-0 z-50 flex items-center justify-center p-4"
        onClick={e => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <DialogPanel
          aria-label="Keyboard shortcuts"
          onClose={onClose}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 4, transition: { duration: 0.12 } }}
          transition={{ duration: 0.15 }}
          onClick={e => e.stopPropagation()}
          className="w-full max-w-sm overflow-y-auto overscroll-contain"
        >
          <div className="dialog-header">
            <div className="flex items-center gap-2">
              <Keyboard aria-hidden="true" className="h-4 w-4 text-[var(--accent-ink)]" />
              <h2 className="text-sm font-bold tracking-tight text-[var(--text-primary)]">Keyboard Shortcuts</h2>
            </div>
            <button
              type="button"
              aria-label="Close shortcuts"
              onClick={onClose}
              className="icon-button shrink-0"
            >
              <X aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
          <label className="flex min-h-11 items-center gap-2.5 border-b border-[var(--border-subtle)] px-5 py-3 text-xs font-semibold">
            <input
              type="checkbox"
              checked={characterShortcutsEnabled}
              onChange={event => onToggleCharacterShortcuts(event.target.checked)}
            />
            Enable single-key shortcuts
          </label>
          <dl className="divide-y divide-[var(--border-subtle)] text-xs px-5 py-2">
            {characterShortcutsEnabled && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-x-2 py-2.5">
                  <dt className="text-[var(--text-secondary)]">Focus workspace search</dt>
                  <dd className="ledger-badge font-mono">/</dd>
                </div>
                {canCreatePipelineTask && (
                  <div className="flex flex-wrap items-center justify-between gap-x-2 py-2.5">
                    <dt className="text-[var(--text-secondary)]">New pipeline brief</dt>
                    <dd className="ledger-badge font-mono">n</dd>
                  </div>
                )}
                <div className="flex flex-wrap items-center justify-between gap-x-2 py-2.5">
                  <dt className="text-[var(--text-secondary)]">Switch teams (All / Content / Design)</dt>
                  <dd className="ledger-badge font-mono">1 / 2 / 3</dd>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-x-2 py-2.5">
                  <dt className="text-[var(--text-secondary)]">Toggle Free Pool</dt>
                  <dd className="ledger-badge font-mono">f</dd>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-x-2 py-2.5">
                  <dt className="text-[var(--text-secondary)]">Open workspace analytics</dt>
                  <dd className="ledger-badge font-mono">a</dd>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-x-2 py-2.5">
                  <dt className="text-[var(--text-secondary)]">Open shortcuts reference</dt>
                  <dd className="ledger-badge font-mono">?</dd>
                </div>
              </>
            )}
            <div className="flex flex-wrap items-center justify-between gap-x-2 py-2.5">
              <dt className="text-[var(--text-secondary)]">Close active modal or popover</dt>
              <dd className="ledger-badge font-mono">Esc</dd>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-x-2 py-2.5">
              <dt className="text-[var(--text-secondary)]">Open card details</dt>
              <dd className="ledger-badge font-mono">Click title</dd>
            </div>
          </dl>
        </DialogPanel>
      </div>
    )}
  </AnimatePresence>
);
