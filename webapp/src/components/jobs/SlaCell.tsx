import { formatDateTime } from '../../lib/constants';
import { PriorityBadge } from '../ui/Badges';

function formatSpan(ms: number): string {
  const absMins = Math.round(Math.abs(ms) / 60000);
  const days = Math.floor(absMins / 1440);
  const hrs = Math.floor((absMins % 1440) / 60);
  const mins = absMins % 60;
  if (days > 0) return `${days}d ${hrs}h`;
  if (hrs > 0) return `${hrs}h ${mins}m`;
  return `${mins}m`;
}

export function SlaCell({
  priority = 3,
  createdAt,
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
  if (noTarget || !targetAt) {
    return (
      <div className="sla">
        <div className="t">
          <PriorityBadge priority={priority} />
          <small>No target</small>
        </div>
      </div>
    );
  }

  const done = ['COMPLETED', 'REQINV', 'INVOICED', 'ARCHIVED'].includes(status);
  const targetMs = new Date(targetAt).getTime();

  if (done) {
    const met = completedAt ? new Date(completedAt).getTime() <= targetMs : true;
    return (
      <div className="sla">
        <div className="t">
          <PriorityBadge priority={priority} />
          <small>{new Date(targetAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}</small>
        </div>
        <div
          className={`mt-1 text-[12px] font-bold ${
            met ? 'text-[var(--limeInk)]' : 'text-[var(--redInk)]'
          }`}
        >
          {met ? 'On target' : 'Past target'}
        </div>
      </div>
    );
  }

  const now = Date.now();
  const leftMs = targetMs - now;
  const startMs = createdAt ? new Date(createdAt).getTime() : targetMs - 24 * 3600000;
  const totalMs = Math.max(3600000, targetMs - startMs);
  const elapsedPct = Math.max(4, Math.min(100, Math.round(((now - startMs) / totalMs) * 100)));

  let cls = '';
  if (leftMs < 0) cls = 'over';
  else if (leftMs < 4 * 3600000 || elapsedPct > 85) cls = 'red';
  else if (leftMs < 24 * 3600000 || elapsedPct > 55) cls = 'amber';

  const span = formatSpan(leftMs);

  return (
    <div className={`sla ${cls}`} title={`Target: ${formatDateTime(targetAt)}`}>
      <div className="t">
        <PriorityBadge priority={priority} />
        <small>
          {new Date(targetAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}
        </small>
      </div>
      <div className="track">
        <i style={{ width: `${leftMs < 0 ? 100 : elapsedPct}%` }} />
      </div>
      <div className="due">
        <span className="left">{leftMs < 0 ? `Overdue ${span}` : `${span} left`}</span>
      </div>
    </div>
  );
}
