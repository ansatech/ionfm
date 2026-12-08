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
      <div className="ion-tabs" role="tablist">
        <button
          type="button"
          onClick={() => onSelectStatus('ALL')}
          className={`ion-tab ${!attn && status === 'ALL' ? 'on' : ''}`}
        >
          <span>All</span>
          <span className="c num">{counts?.ALL ?? 0}</span>
        </button>

        {STATUS_ORDER.map((st) => {
          const meta = STATUS_META[st];
          const on = !attn && status === st;
          return (
            <button
              key={st}
              type="button"
              onClick={() => onSelectStatus(st)}
              className={`ion-tab ${on ? 'on' : ''}`}
            >
              <span className="sd" style={{ background: meta.color }} />
              <span>{meta.short}</span>
              <span className="c num">{counts?.[st] ?? 0}</span>
            </button>
          );
        })}
      </div>

      {activeMeta?.subs && (
        <div className="flex flex-wrap items-center gap-1.5 px-5 py-2.5 bg-[var(--soft)] border-b border-[var(--line2)]">
          <button
            type="button"
            onClick={() => onSelectSubStatus('')}
            className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer ${
              !subStatus
                ? 'bg-white border border-[var(--line)] text-[var(--head)]'
                : 'text-[var(--muted)] hover:text-[var(--head)]'
            }`}
          >
            All {activeMeta.label}
          </button>
          {activeMeta.subs.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => onSelectSubStatus(s)}
              className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer ${
                subStatus === s
                  ? 'bg-white border border-[var(--line)] text-[var(--head)]'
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
