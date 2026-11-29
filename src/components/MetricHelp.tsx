import { useCallback, useId, useLayoutEffect, useRef, useState } from 'react';
import { Info } from 'lucide-react';
import { useAnchoredPopover } from '../hooks/useAnchoredPopover';

export const efficiencyHelp = 'Estimated hours divided by billable hours for completed work with both values. 100% means on estimate. For example, 10h estimated ÷ 6h billable rounds to 167%, or 4h under estimate.';
export const utilizationHelp = 'Assigned hours are estimates spread across scheduled workdays and split among assignees. Undated assignments with an estimate count on the current report day once started. Overdue work can still add load points after its scheduled hours end.';
export const loadHelp = 'Load points reflect active work, weighted by cognitive load, task status and deadline pressure. Shared work is split among assignees. Load can be high even when few estimated hours are scheduled today.';
export const assignmentLoadHelp = 'Load can be high even when 0h is scheduled today. For example, an overdue High task in progress with one assignee can add 3 points (2× load × 1.5 overdue weight) after its scheduled hours end. The 1×, 1.5× and 2× choices are cognitive load weights. Status, deadlines and shared ownership affect the points.';

export function MetricHelp({ label, detail }: { label: string; detail: string }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLSpanElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useLayoutEffect(() => {
    const popover = popoverRef.current;
    if (!open || !popover) return;
    // The top layer avoids clipping without moving the help outside its dialog.
    popover.showPopover();
    return () => popover.hidePopover();
  }, [open]);
  const { position } = useAnchoredPopover({ isOpen: open, triggerRef, popoverRef, onClose: close, dismissOnOutOfView: true });

  return (
    <span className="inline-flex shrink-0" onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) close();
    }}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={id}
        aria-describedby={open ? `${id}-text` : undefined}
        onClick={() => setOpen(value => !value)}
        className="mobile-tap-square relative inline-grid h-3.5 min-h-0 w-3.5 place-items-center rounded text-[var(--text-primary)] hover:bg-[var(--accent-soft)] focus-visible:bg-[var(--accent-soft)] aria-expanded:bg-[var(--accent-soft)] cursor-pointer before:absolute before:-inset-1.5 before:content-[''] pointer-coarse:before:content-none"
      >
        <Info aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2.5} />
      </button>
      <span role="status" className="sr-only">{open ? detail : null}</span>
      <span
        id={id}
        ref={popoverRef}
        popover="manual"
        className="menu-surface fixed inset-auto m-0 max-h-[calc(100dvh-20px)] w-56 max-w-[calc(100vw-20px)] flex-col overflow-hidden rounded-[7px] border border-[var(--border)] text-left text-xs font-normal text-[var(--text-primary)] open:flex"
        style={open && position ? position : { visibility: 'hidden' }}
      >
        <span id={`${id}-text`} tabIndex={open ? 0 : -1} className="block min-h-0 overflow-y-auto wrap-anywhere p-2.5 focus-visible:outline-offset-[-2px]">
          {detail}
        </span>
        <span className="flex shrink-0 justify-end border-t border-[var(--border)] p-1">
          <button
            type="button"
            aria-label="Close metric help"
            className="button-secondary mobile-tap-control"
            onMouseDown={event => event.preventDefault()}
            onClick={() => {
              triggerRef.current?.focus({ preventScroll: true });
              close();
            }}
          >
            Close
          </button>
        </span>
      </span>
    </span>
  );
}
