import { useNavigate } from 'react-router';
import { Icon } from '../../components/ui/Icon';
import { CONDC, DAY, daysTo, dmy, inWarr, type Asset, type Cond } from './assetModel';

/** Condition chip (the prototype's condChip). */
export function CondChip({ c }: { c: Cond }) {
  const k = CONDC[c] ?? CONDC.Good;
  return (
    <span className="och" style={{ background: k[1], color: k[2] }}>
      <i style={{ background: k[0] }} />
      {c || 'Good'}
    </span>
  );
}

/** "In warranty" tag (warrTag). */
export function WarrTag({ a }: { a: Asset }) {
  if (!inWarr(a) || !a.warr) return null;
  return (
    <span className="wtag" title={`In warranty until ${dmy(a.warr)}`}>
      <Icon name="shield" />
      In warranty
    </span>
  );
}

/** When an asset with no job auto-logs one: 14 days before it is due. */
export const autoLogAt = (a: Asset) => (a.next ? new Date(+a.next - 14 * DAY) : null);

/** The asset's open job, or what happens next (ajTag). */
export function AjTag({ a }: { a: Asset }) {
  const navigate = useNavigate();
  const j = a.openJob;
  if (j) {
    return (
      <>
        <button
          type="button"
          className={j.auto ? 'ajt auto' : 'ajt'}
          title={`${j.auto ? 'Logged automatically 14 days before the service is due. ' : ''}Open job ${j.no}`}
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/jobs/${j.no}`);
          }}
        >
          <Icon name={j.auto ? 'clock' : 'jobs'} />
          <u>Job {j.no}</u>
        </button>
        <small className="muted ajs">{j.auto ? 'Auto, ' + j.when.toLowerCase().replace('po', 'PO') : j.when}</small>
      </>
    );
  }
  if (!a.next) return null;
  const d = daysTo(a.next);
  if (d < 0) return <span className="ajt none red">No job booked</span>;
  if (d <= 30) {
    const at = autoLogAt(a)!;
    return (
      <>
        <span className="ajt none">No job yet</span>
        <small className="muted ajs">{at > new Date() ? 'Auto-logs ' + dmy(at) : 'Log one now'}</small>
      </>
    );
  }
  return null;
}
