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
        className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full text-xs font-bold whitespace-nowrap"
        style={{ background: st.bg, color: st.ink }}
      >
        <span className="w-2 h-2 rounded-full shrink-0" style={{ background: st.color }} />
        {st.short}
      </span>
      {subStatus && <div className="text-[11px] text-[var(--muted)] mt-0.5">{subStatus}</div>}
    </div>
  );
}

const PRI_CHIP: Record<number, { box: string }> = {
  1: { box: 'bg-[var(--red)] text-white' },
  2: { box: 'bg-[var(--amber)] text-[#3A2304]' },
  3: { box: 'bg-[var(--soft)] text-[var(--head)] ring-1 ring-inset ring-[var(--line)]' },
  4: { box: 'bg-[var(--limeSoft)] text-[var(--limeInk)]' },
  5: { box: 'bg-[var(--soft)] text-[var(--head)] ring-1 ring-inset ring-[var(--line)]' },
  6: { box: 'bg-[var(--soft)] text-[var(--muted)] ring-1 ring-inset ring-[var(--line)]' },
  7: { box: 'bg-[#F0EBFA] text-[#5A4596]' },
};

export function PriorityBadge({ priority, showCode = false }: { priority: number; showCode?: boolean }) {
  const pri = PRIORITY_META[priority] || PRIORITY_META[3];
  const box = PRI_CHIP[priority]?.box || PRI_CHIP[3].box;
  return (
    <span className="inline-flex items-center gap-1.5 text-[12.5px] font-bold text-[var(--head)] whitespace-nowrap">
      <i className={`w-5 h-5 rounded-[6px] inline-flex items-center justify-center not-italic text-[10.5px] font-extrabold ${box}`}>
        P{priority}
      </i>
      {showCode && <span>{pri.label}</span>}
    </span>
  );
}

const TTAG_CLS: Record<JobType, string> = {
  CALL: 'ttag call',
  SERVICE: 'ttag service',
  PROJECT: 'ttag project',
  INSTALL: 'ttag install',
  QUOTE: 'ttag quote',
};

export function TypeBadge({ type }: { type: JobType }) {
  const ty = TYPE_META[type];
  return <span className={TTAG_CLS[type] || 'ttag call'}>{ty.label}</span>;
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
  const dim = size === 'sm' ? 'w-7 h-7 text-[11px] ring-2 ring-white' : 'w-[34px] h-[34px] text-xs';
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
