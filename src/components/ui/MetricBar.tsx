interface MetricBarProps {
  label: string;
  value: number;
  max?: number;
  reference?: number;
  detail?: string;
  describedBy?: string;
  tone?: 'blue' | 'green' | 'amber' | 'red';
}

export function MetricBar({ label, value, max = 100, reference, detail, describedBy, tone = 'blue' }: MetricBarProps) {
  const safeValue = Number.isFinite(value) ? Math.max(0, value) : 0;
  const limit = max > 0 ? max : 100;
  const colors = { blue: 'bg-blue-600 dark:bg-blue-400', green: 'bg-[var(--success-indicator)]', amber: 'bg-[var(--warning-indicator)]', red: 'bg-[var(--danger-indicator)]' };
  return (
    <div role="meter" aria-label={label} aria-describedby={describedBy} aria-valuemin={0} aria-valuemax={limit} aria-valuenow={Math.min(limit, safeValue)} aria-valuetext={detail ?? `${safeValue} of ${limit}`} className={`metric-track ${reference === undefined ? '' : 'relative overflow-visible'}`}>
      <div className={`metric-fill ${colors[tone]}`} style={{ transform: `scaleX(${Math.min(1, safeValue / limit)})` }} />
      {reference !== undefined && (
        <span aria-hidden="true" className="metric-reference absolute top-1/2 h-2.5 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--text-primary)]" style={{ left: `${reference / limit * 100}%` }} />
      )}
    </div>
  );
}
