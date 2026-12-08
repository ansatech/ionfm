import { priorityLabel } from '../jobMeta';
import { countdownText, daysUntil, dmy, hm, isOpen, slaLight, targetMet } from '../jobList';
import type { JobListItem } from '../types';

function PriorityChip({ priority, clientPriority }: { priority: number; clientPriority: string | null }) {
  return (
    <span className={`prb p${priority}`} title={clientPriority ? `Client priority: ${clientPriority}` : undefined}>
      {priorityLabel(priority)}
    </span>
  );
}

/** Priority chip, live countdown light and due date (the prototype's priCell). */
export function PriorityCell({ job, now }: { job: JobListItem; now: number }) {
  const open = isOpen(job);

  // PPM jobs count down to the service date in whole days.
  if (job.type === 'SERVICE') {
    let cls = 'met';
    let text = 'Serviced';
    if (open && job.targetAt) {
      const days = daysUntil(job.targetAt, now);
      const over = new Date(job.targetAt).getTime() < now;
      cls = over ? 'over' : days <= 7 ? 'amber' : 'green';
      text = over ? (days < 0 ? `Overdue ${-days}d` : 'Overdue') : days <= 0 ? 'Due today' : `Due in ${days}d`;
    } else if (open) {
      cls = 'met';
      text = 'No date';
    }
    return (
      <div className="pc">
        <span className="prb pserv">PPM</span>
        <div className={`cd ${cls}`}>
          <i />
          <span>{text}</span>
        </div>
        <div className="pdue">Service due {dmy(job.targetAt)}</div>
      </div>
    );
  }

  if (open && (job.noTarget || !job.targetAt)) {
    return (
      <div className="pc">
        <PriorityChip priority={job.priority} clientPriority={job.clientPriority} />
        <div className="cd met">
          <i />
          <span>No target</span>
        </div>
      </div>
    );
  }

  const light = slaLight(job, now);
  const met = targetMet(job);
  return (
    <div className="pc">
      <PriorityChip priority={job.priority} clientPriority={job.clientPriority} />
      {light && job.targetAt ? (
        <div className={`cd ${light}`}>
          <i />
          <span>{countdownText(job.targetAt, now)}</span>
        </div>
      ) : (
        <div className={`cd ${met ? 'met' : 'miss'}`}>
          <i />
          <span>{met ? 'Met' : 'Missed'}</span>
        </div>
      )}
      {job.targetAt && (
        <div className="pdue">
          Due {dmy(job.targetAt)} {hm(job.targetAt)}
        </div>
      )}
    </div>
  );
}
