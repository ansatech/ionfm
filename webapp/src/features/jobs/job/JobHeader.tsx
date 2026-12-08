import { useCallback, useRef, useState } from 'react';
import { Icon } from '../../../components/ui/Icon';
import { PopoverMenu } from '../../../components/ui/PopoverMenu';
import { StatusPill } from '../components/StatusPill';
import { JOB_TYPES, PRIORITIES, priorityLabel } from '../jobMeta';
import { countdownText, gbp, slaLight } from '../jobList';
import type { JobDetail } from './jobApi';
import type { JobDraft } from './jobDraft';

/** Response time per priority in hours; Planned has none. From the prototype's PRI table. */
const PRIORITY_HOURS: Record<number, number | null> = { 1: 2, 2: 4, 3: 24, 4: 72, 5: 240, 6: 720, 7: null };
const PRIORITY_SLA: Record<number, string> = {
  1: 'Due in 2 hours',
  2: 'Due in 4 hours',
  3: 'Due in 24 hours',
  4: 'Due in 3 days',
  5: 'Due in 10 days',
  6: 'Due in 30 days',
  7: 'By target date',
};

/** Target for a priority counted from now; Planned defaults to 14 days at 17:00 (as targetFor). */
function targetForPriority(p: number, now = new Date()): string {
  const h = PRIORITY_HOURS[p];
  if (h) return new Date(now.getTime() + h * 3_600_000).toISOString();
  const d = new Date(now);
  d.setDate(d.getDate() + 14);
  d.setHours(17, 0, 0, 0);
  return d.toISOString();
}

/** 06:00 to 20:00 in 15-minute steps, as the prototype's TIMES. */
const TIMES = (() => {
  const out: string[] = [];
  for (let h = 6; h <= 20; h++)
    for (const m of [0, 15, 30, 45]) {
      if (h === 20 && m) break;
      out.push(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
    }
  return out;
})();

const pad = (n: number) => String(n).padStart(2, '0');
const localDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const localTime = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

const chevronDown = (
  <svg className="ico" viewBox="0 0 24 24" aria-hidden="true">
    <path d="m6 9 6 6 6-6" />
  </svg>
);

type Props = {
  job: JobDetail;
  draft: JobDraft;
  change: (patch: Partial<JobDraft>) => void;
  now: number;
};

export function JobHeader({ job, draft, change, now }: Props) {
  const priRef = useRef<HTMLButtonElement>(null);
  const [priOpen, setPriOpen] = useState(false);
  const closePri = useCallback(() => setPriOpen(false), []);

  const type = job.type === 'QUOTE' ? null : JOB_TYPES[job.type];
  const isService = job.type === 'SERVICE';
  const planned = draft.priority === 7 && job.type === 'CALL';
  const showDeadline = job.type !== 'PROJECT';

  // Countdown reflects unsaved priority/target changes, as in the prototype.
  const live = { ...job, status: draft.status, priority: draft.priority, targetAt: draft.targetAt, noTarget: draft.noTarget };
  const light = slaLight(live, now);

  const target = draft.targetAt ? new Date(draft.targetAt) : null;
  const setTarget = (date: string, time: string) => {
    if (!date) return change({ targetAt: null });
    change({ targetAt: new Date(`${date}T${time || '17:00'}:00`).toISOString(), noTarget: false });
  };
  const time = target ? localTime(target) : '17:00';
  const times = TIMES.includes(time) ? TIMES : [...TIMES, time].sort();

  const site = [job.site.name, job.site.address, job.site.postcode].filter(Boolean).join(', ');

  return (
    <div className="jph1">
      <div className="jptop">
        <div className="jpk">
          {type && <span className={`ttag ${type.cls}`}>{type.label}</span>}
          <span className="jpno num">{job.jobNumber}</span>
          {job.category && <span className="jpcat">{job.category}</span>}
        </div>
        <h1 className="jpt">{job.name || job.site.name || 'Untitled job'}</h1>
      </div>

      <div className="jpright">
        <div className="jpanel">
          <div className="jpcell">
            <small>Status</small>
            <div>
              <StatusPill
                status={draft.status}
                subStatus={draft.subStatus}
                onChange={(status, subStatus) => change({ status, subStatus })}
              />
            </div>
          </div>
          <div className="jpcell">
            <small>{isService ? 'Type' : 'Priority'}</small>
            {isService ? (
              <span className="prb pserv">PPM</span>
            ) : (
              <>
                <button
                  ref={priRef}
                  type="button"
                  className="jpprib"
                  aria-label="Change priority"
                  aria-haspopup="menu"
                  aria-expanded={priOpen}
                  onClick={() => setPriOpen((o) => !o)}
                >
                  <span className={`prb p${draft.priority}`}>{priorityLabel(draft.priority)}</span>
                  {chevronDown}
                </button>
                <PopoverMenu
                  anchorRef={priRef}
                  open={priOpen}
                  onClose={closePri}
                  items={Object.keys(PRIORITIES).map((k) => {
                    const p = Number(k);
                    return {
                      key: k,
                      content: (
                        <>
                          <span className={`prb p${p}`}>{priorityLabel(p)}</span>
                          <span className="mc">{PRIORITY_SLA[p]}</span>
                        </>
                      ),
                      onSelect: () =>
                        change({ priority: p, targetAt: targetForPriority(p), noTarget: false }),
                    };
                  })}
                />
              </>
            )}
            {light && draft.targetAt && (
              <span className={`cd ${light}`}>
                <i />
                <span>{countdownText(draft.targetAt, now)}</span>
              </span>
            )}
          </div>
          {showDeadline && (
            <div className="jpcell">
              <small>
                {isService ? 'Service due' : 'Target'}
                {planned && (
                  <label
                    className={draft.noTarget ? 'ecv mini' : 'ecv mini on'}
                    title="Planned work has no target date unless you set one"
                  >
                    <input
                      type="checkbox"
                      checked={!draft.noTarget}
                      onChange={(e) =>
                        change(
                          e.target.checked
                            ? { noTarget: false, targetAt: draft.targetAt ?? targetForPriority(7) }
                            : { noTarget: true, targetAt: null },
                        )
                      }
                    />
                    <span className="bx">
                      <Icon name="check" />
                    </span>
                  </label>
                )}
              </small>
              <div className={planned && draft.noTarget ? 'dtone dis' : 'dtone'}>
                <input
                  type="date"
                  className="in jpdate"
                  value={target ? localDate(target) : ''}
                  disabled={planned && draft.noTarget}
                  onChange={(e) => setTarget(e.target.value, time)}
                  aria-label={isService ? 'Service due date' : 'Target date'}
                />
                <i className="dtsep" />
                <select
                  className="in jptime"
                  value={time}
                  disabled={!target}
                  onChange={(e) => target && setTarget(localDate(target), e.target.value)}
                  aria-label="Target time"
                >
                  {times.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="jpinfo jpi2">
        <div className="jpm">
          <span>
            <b>{job.client.name}</b>
          </span>
          <span className="jsitel" title={site}>
            <Icon name="pin" />
            {site}
          </span>
        </div>
        <div className="jpm jpo">
          <label className="jpref">
            <span>Order no.</span>
            <input
              className="jprefi num"
              value={draft.orderRef === 'None' ? '' : draft.orderRef}
              onChange={(e) => change({ orderRef: e.target.value })}
              placeholder="Add PO no."
              aria-label="Order number"
            />
          </label>
        </div>
        <div className="jpcs" />
        <div className="jpm jpo jpv">
          {job.value ? (
            <span>
              Value <b className="num">{gbp(job.value)}</b>
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}
