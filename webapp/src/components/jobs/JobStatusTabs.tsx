import { type JobStatus, STATUS_META, STATUS_ORDER } from '../../lib/constants';

export function JobStatusTabs({
  status,
  subStatus,
  attn,
  counts,
  onSelectStatus,
  onSelectSubStatus,
}: {
  status: string;
  subStatus: string;
  attn: string;
  counts?: Record<string, number>;
  onSelectStatus: (st: string) => void;
  onSelectSubStatus: (sub: string) => void;
}) {
  const activeMeta = status !== 'ALL' ? STATUS_META[status as JobStatus] : null;

  return (
    <>
      <div className="flex items-center gap-1 overflow-x-auto px-3 pt-2.5 border-b border-[var(--line2)]">
        <button
          type="button"
          onClick={() => onSelectStatus('ALL')}
          className={`px-3 py-2 text-xs font-semibold border-b-2 whitespace-nowrap ${
            !attn && status === 'ALL'
              ? 'border-[var(--lime)] text-[var(--head)]'
              : 'border-transparent text-[var(--muted)] hover:text-[var(--head)]'
          }`}
        >
          All{' '}
          <span className="ml-1 px-1.5 py-0.5 rounded bg-[var(--soft)] num">
            {counts?.ALL ?? 0}
          </span>
        </button>
        {STATUS_ORDER.map((st) => {
          const meta = STATUS_META[st];
          const on = !attn && status === st;
          return (
            <button
              key={st}
              type="button"
              onClick={() => onSelectStatus(st)}
              className={`px-3 py-2 text-xs font-semibold border-b-2 whitespace-nowrap flex items-center gap-1.5 ${
                on
                  ? 'border-[var(--lime)] text-[var(--head)]'
                  : 'border-transparent text-[var(--muted)] hover:text-[var(--head)]'
              }`}
            >
              <span className="w-2 h-2 rounded-full" style={{ background: meta.color }} />
              <span>{meta.short}</span>
              <span className="px-1.5 py-0.5 rounded bg-[var(--soft)] num text-[11px]">
                {counts?.[st] ?? 0}
              </span>
            </button>
          );
        })}
      </div>

      {activeMeta?.subs && (
        <div className="flex flex-wrap items-center gap-1.5 px-4 py-2 bg-[var(--soft)] border-b border-[var(--line2)]">
          <button
            type="button"
            onClick={() => onSelectSubStatus('')}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium ${
              !subStatus ? 'bg-white border border-[var(--line)] text-[var(--head)]' : 'text-[var(--muted)]'
            }`}
          >
            All {activeMeta.label}
          </button>
          {activeMeta.subs.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => onSelectSubStatus(s)}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium ${
                subStatus === s
                  ? 'bg-white border border-[var(--line)] text-[var(--head)] font-semibold'
                  : 'text-[var(--muted)] hover:text-[var(--head)]'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
