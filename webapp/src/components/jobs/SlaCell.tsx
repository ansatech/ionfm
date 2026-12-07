import { formatDateTime } from '../../lib/constants';

export function SlaCell({
  targetAt,
  noTarget,
  status,
}: {
  targetAt?: string | null;
  noTarget?: boolean;
  status: string;
}) {
  if (noTarget || !targetAt) {
    return <span className="text-[11px] text-[var(--faint)]">No target</span>;
  }
  const done = ['COMPLETED', 'REQINV', 'INVOICED', 'ARCHIVED'].includes(status);
  const diffMs = new Date(targetAt).getTime() - Date.now();

  if (done) {
    return <span className="text-[11px] text-[var(--muted)]">{formatDateTime(targetAt)}</span>;
  }

  const absMins = Math.round(Math.abs(diffMs) / 60000);
  const days = Math.floor(absMins / 1440);
  const hrs = Math.floor((absMins % 1440) / 60);
  const mins = absMins % 60;
  const span = days > 0 ? `${days}d ${hrs}h` : hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;

  if (diffMs < 0) {
    return (
      <span
        title={formatDateTime(targetAt)}
        className="inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-semibold bg-[var(--redSoft)] text-[var(--redInk)]"
      >
        Overdue {span}
      </span>
    );
  }
  if (diffMs < 4 * 3600000) {
    return (
      <span
        title={formatDateTime(targetAt)}
        className="inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-semibold bg-[var(--amberSoft)] text-[var(--amberInk)]"
      >
        Due in {span}
      </span>
    );
  }
  return (
    <span title={formatDateTime(targetAt)} className="text-[11px] text-[var(--ink)] num">
      {span} left
    </span>
  );
}
