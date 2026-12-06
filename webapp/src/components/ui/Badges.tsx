import {
  type JobStatus,
  type JobType,
  PRIORITY_META,
  STATUS_META,
  TYPE_META,
} from '../../lib/constants';

export function StatusBadge({ status, subStatus }: { status: JobStatus; subStatus?: string | null }) {
  const st = STATUS_META[status];
  return (
    <div>
      <span
        className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold"
        style={{ background: st.bg, color: st.ink }}
      >
        <span className="w-1.5 h-1.5 rounded-full" style={{ background: st.color }} />
        {st.short}
      </span>
      {subStatus && <div className="text-[10px] text-[var(--muted)] mt-0.5">{subStatus}</div>}
    </div>
  );
}

export function PriorityBadge({ priority, showCode = false }: { priority: number; showCode?: boolean }) {
  const pri = PRIORITY_META[priority] || PRIORITY_META[3];
  return (
    <span className={`inline-block px-2 py-0.5 rounded border text-[11px] font-semibold ${pri.cls}`}>
      {showCode ? `P${priority} · ${pri.label}` : pri.label}
    </span>
  );
}

export function TypeBadge({ type }: { type: JobType }) {
  const ty = TYPE_META[type];
  return (
    <span className={`inline-block px-2 py-0.5 rounded border text-[11px] font-semibold ${ty.badgeClass}`}>
      {ty.label}
    </span>
  );
}

export function Avatar({
  initials,
  color,
  size = 'md',
  title,
}: {
  initials: string;
  color: string;
  size?: 'sm' | 'md';
  title?: string;
}) {
  const dim = size === 'sm' ? 'w-6 h-6 text-[10px] border-2 border-white' : 'w-7 h-7 text-[11px]';
  return (
    <span
      title={title}
      className={`${dim} rounded-full inline-flex items-center justify-center font-bold text-white shrink-0`}
      style={{ background: color }}
    >
      {initials}
    </span>
  );
}
