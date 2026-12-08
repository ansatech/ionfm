import { formatDateTime, PRIORITY_META } from '../../lib/constants';

function formatSpan(ms: number): string {
  const absMins = Math.round(Math.abs(ms) / 60000);
  const days = Math.floor(absMins / 1440);
  const hrs = Math.floor((absMins % 1440) / 60);
  const mins = absMins % 60;
  if (days > 0) return `${days}d ${hrs}h`;
  if (hrs > 0) return `${hrs}h ${mins}m`;
  return `${mins}m`;
}

function formatDueShort(iso: string): string {
  const d = new Date(iso);
  const date = d.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: '2-digit' });
  const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return `${date} ${time}`;
}

export function SlaCell({
  priority = 3,
  targetAt,
  completedAt,
  noTarget,
  status,
}: {
  priority?: number;
  createdAt?: string;
  targetAt?: string | null;
  completedAt?: string | null;
  noTarget?: boolean;
  status: string;
}) {
  const priMeta = PRIORITY_META[priority] || PRIORITY_META[3];
  const priChipCls =
    priority === 1
      ? 'bg-[var(--redSoft)] text-[var(--redInk)]'
      : priority === 2 || priority === 3
        ? 'bg-[var(--amberSoft)] text-[var(--amberInk)]'
        : priority === 7
          ? 'bg-[var(--limeSoft)] text-[var(--limeInk)]'
          : 'bg-[var(--soft)] text-[var(--head)]';

  if (noTarget || !targetAt) {
    return (
      <div className="flex flex-col items-center text-center leading-tight">
        <span className={`px-2 py-0.5 rounded-[7px] text-[11px] font-bold ${priChipCls}`}>
          {priority === 7 ? 'PPM' : priMeta.label}
        </span>
        <span className="text-[11px] text-[var(--faint)] mt-1">No target</span>
      </div>
    );
  }

  const done = ['COMPLETED', 'REQINV', 'INVOICED', 'ARCHIVED'].includes(status);
  const targetMs = new Date(targetAt).getTime();

  if (done) {
    const met = completedAt ? new Date(completedAt).getTime() <= targetMs : true;
    return (
      <div className="flex flex-col items-center text-center leading-tight">
        <span className={`px-2 py-0.5 rounded-[7px] text-[11px] font-bold ${priChipCls}`}>
          {priority === 7 ? 'PPM' : priMeta.label}
        </span>
        <div
          className={`mt-1 inline-flex items-center gap-1 text-[11.5px] font-bold ${
            met ? 'text-[var(--limeInk)]' : 'text-[var(--redInk)]'
          }`}
        >
          <i
            className="w-2 h-2 rounded-full inline-block"
            style={{ background: met ? '#2E9A5B' : '#D64545' }}
          />
          <span>{met ? 'On target' : 'Past target'}</span>
        </div>
        <div className="text-[10.5px] text-[var(--muted)] num mt-0.5">
          Due {formatDueShort(targetAt)}
        </div>
      </div>
    );
  }

  const leftMs = targetMs - Date.now();
  const span = formatSpan(leftMs);
  const dotColor =
    leftMs < 0 ? '#D64545' : leftMs < 4 * 3600000 ? '#D64545' : leftMs < 24 * 3600000 ? '#E39B2D' : '#2E9A5B';
  const textColor =
    leftMs < 0
      ? 'text-[var(--redInk)]'
      : leftMs < 4 * 3600000
        ? 'text-[var(--redInk)]'
        : leftMs < 24 * 3600000
          ? 'text-[var(--amberInk)]'
          : 'text-[var(--head)]';

  return (
    <div
      className="flex flex-col items-center text-center leading-tight"
      title={`Target: ${formatDateTime(targetAt)}`}
    >
      <span className={`px-2 py-0.5 rounded-[7px] text-[11px] font-bold ${priChipCls}`}>
        {priority === 7 ? 'PPM' : priMeta.label}
      </span>
      <div className={`mt-1 inline-flex items-center gap-1 text-[11.5px] font-bold num ${textColor}`}>
        <i className="w-2 h-2 rounded-full inline-block shrink-0" style={{ background: dotColor }} />
        <span>{leftMs < 0 ? `Overdue ${span}` : `${span} left`}</span>
      </div>
      <div className="text-[10.5px] text-[var(--muted)] num mt-0.5">
        Due {formatDueShort(targetAt)}
      </div>
    </div>
  );
}
