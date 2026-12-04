import React, { useCallback, useEffect, useRef, useState } from 'react';

interface ColumnScrollAreaProps {
  children: React.ReactNode;
  taskCount: number;
  unconstrained?: boolean;
}

export function ColumnScrollArea({
  children,
  taskCount,
  unconstrained = false,
}: ColumnScrollAreaProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [hasMoreBelow, setHasMoreBelow] = useState(false);

  const checkOverflow = useCallback(() => {
    if (unconstrained) {
      setHasMoreBelow(false);
      return;
    }
    const el = scrollRef.current;
    if (!el) return;
    setHasMoreBelow(el.scrollHeight - el.clientHeight - el.scrollTop > 6);
  }, [unconstrained]);

  useEffect(() => {
    checkOverflow();
    if (unconstrained) return;
    const el = scrollRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(checkOverflow);
    ro.observe(el);
    return () => ro.disconnect();
  }, [checkOverflow, taskCount, unconstrained]);

  return (
    <>
      <div
        ref={scrollRef}
        onScroll={checkOverflow}
        className={`flex-1 space-y-2 pt-0.5 pb-1 pr-0.5 ${
          unconstrained ? '' : 'max-h-[385px] overflow-y-auto'
        }`}
      >
        {children}
      </div>
      {hasMoreBelow && (
        <div className="pt-1.5 mt-1 border-t border-[var(--border-subtle)] text-center text-xs font-medium text-[var(--text-muted)] tabular-nums">
          More tasks below ({taskCount} total) · Scroll
        </div>
      )}
    </>
  );
}
