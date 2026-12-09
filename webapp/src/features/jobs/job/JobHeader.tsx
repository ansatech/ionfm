import { useCallback, useRef, useState, type ReactNode } from 'react';
import { Icon } from '../../../components/ui/Icon';
import { PopoverMenu } from '../../../components/ui/PopoverMenu';
import { pillDataOf } from '../../quotes/quoteMeta';
import { QuoteStatusPill } from '../../quotes/QuoteStatusPill';
import { StatusPill } from '../components/StatusPill';
import { JOB_TYPES, PRIORITIES, priorityLabel } from '../jobMeta';
import { countdownText, gbp, slaLight } from '../jobList';
import { PRIORITY_SLA, localDate, localTime, targetForPriority, timesWith } from '../jobTiming';
import type { JobDetail } from './jobApi';
import type { JobDraft } from './jobDraft';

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
  /** Client and site as picked in the draft (they may differ from the saved job). */
  clientName: string;
  site: { name: string; address: string | null; postcode: string | null } | null;
  onEdit: () => void;
  /** Quotes only: Send, Preview, Chase and Convert to job. */
  quoteActions?: ReactNode;
};

export function JobHeader({ job, draft, change, now, clientName, site, onEdit, quoteActions }: Props) {
  const priRef = useRef<HTMLButtonElement>(null);
  const [priOpen, setPriOpen] = useState(false);
  const closePri = useCallback(() => setPriOpen(false), []);

  const isQuote = draft.type === 'QUOTE';
  const type = draft.type === 'QUOTE' ? null : JOB_TYPES[draft.type];
  const quoteFor = isQuote ? JOB_TYPES[draft.quoteFor] : null;
  const isService = draft.type === 'SERVICE';
  const planned = draft.priority === 7 && draft.type === 'CALL';
  const showDeadline = draft.type !== 'PROJECT' && !isQuote;

  // Countdown reflects unsaved priority/target changes, as in the prototype.
  const live = {
    ...job,
    type: draft.type,
    status: draft.status,
    priority: draft.priority,
    targetAt: draft.targetAt,
    noTarget: draft.noTarget,
  };
  const light = slaLight(live, now);

  const target = draft.targetAt ? new Date(draft.targetAt) : null;
  const setTarget = (date: string, time: string) => {
    if (!date) return change({ targetAt: null });
    change({ targetAt: new Date(`${date}T${time || '17:00'}:00`).toISOString(), noTarget: false });
  };
  const time = target ? localTime(target) : '17:00';
  const times = timesWith(time);

  const siteLine = site ? [site.name, site.address, site.postcode].filter(Boolean).join(', ') : 'Choose a site';

  return (
    <div className="jph1">
      <div className="jptop">
        <div className="jpk">
          {type && <span className={`ttag ${type.cls}`}>{type.label}</span>}
          {isQuote && <span className="ttag quote">Quote</span>}
          <span className="jpno num">
            {isQuote ? 'QU-' : ''}
            {job.jobNumber}
          </span>
          {quoteFor && <span className="jpcat">{quoteFor.label}</span>}
          {draft.category && <span className="jpcat">{draft.category}</span>}
        </div>
        <h1 className="jpt">{draft.name.trim() || site?.name || 'Untitled job'}</h1>
      </div>

      <div className="jpright">
        <div className="jpanel">
          <div className="jpcell">
            <small>Status</small>
            <div>
              {isQuote ? (
                <QuoteStatusPill quote={pillDataOf(job)} />
              ) : (
                <StatusPill
                  status={draft.status}
                  subStatus={draft.subStatus}
                  onChange={(status, subStatus) => change({ status, subStatus })}
                />
              )}
            </div>
          </div>
          <div className="jpcell" hidden={isQuote}>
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
                      onSelect: () => change({ priority: p, targetAt: targetForPriority(p), noTarget: false }),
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
        <div className="jpa">
          {quoteActions}
          <button type="button" className="btn" onClick={onEdit}>
            <Icon name="edit" />
            Edit
          </button>
        </div>
      </div>

      <div className="jpinfo jpi2">
        <div className="jpm">
          <span>
            <b>{clientName}</b>
          </span>
          <span className="jsitel" title={siteLine}>
            <Icon name="pin" />
            {siteLine}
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
