import type { KeyboardEvent, MouseEvent } from 'react';
import type { JobStatus } from '../../../types/api';
import { JOB_TYPES } from '../jobMeta';
import { dmy, gbp, hm, jobEngineers, realOrderRef, type SortKey } from '../jobList';
import type { JobListItem } from '../types';
import { EngineerStack } from './EngineerStack';
import { JobFlags } from './JobFlags';
import { PriorityCell } from './PriorityCell';
import { StatusPill } from './StatusPill';


export type RowClick = { id: number; ctrl: boolean; shift: boolean };

type JobsTableProps = {
  jobs: JobListItem[];
  now: number;
  sort: SortKey;
  dir: 1 | -1;
  onSort: (key: SortKey) => void;
  selected: Set<number>;
  onToggle: (id: number, opts: { shift: boolean }) => void;
  onToggleAll: (checked: boolean) => void;
  onRowClick: (click: RowClick) => void;
  onStatusChange: (job: JobListItem, status: JobStatus, subStatus: string | null) => void;
};

export function JobsTable(props: JobsTableProps) {
  const { jobs, now, sort, dir, onSort, selected, onToggleAll } = props;
  const allSelected = jobs.length > 0 && jobs.every((j) => selected.has(j.id));

  const th = (key: SortKey, label: string) => {
    const on = sort === key;
    return (
      <th
        className={on ? 'sortable sorted' : 'sortable'}
        aria-sort={on ? (dir > 0 ? 'ascending' : 'descending') : 'none'}
        onClick={() => onSort(key)}
      >
        {label}
        <span className="ar">{on && dir < 0 ? '↓' : '↑'}</span>
      </th>
    );
  };

  return (
    <div className="tw">
      <table className="jobs">
        <colgroup>
          <col style={{ width: 40 }} />
          <col style={{ width: '8%' }} />
          <col style={{ width: '18%' }} />
          <col style={{ width: '18%' }} />
          <col style={{ width: '11%' }} />
          <col style={{ width: '8%' }} />
          <col style={{ width: '13%' }} />
          <col style={{ width: '12%' }} />
          <col style={{ width: '8%' }} />
          <col style={{ width: '8%' }} />
        </colgroup>
        <thead>
          <tr>
            <th>
              <input
                type="checkbox"
                checked={allSelected}
                onChange={(e) => onToggleAll(e.target.checked)}
                aria-label="Select all"
              />
            </th>
            {th('type', 'Type')}
            {th('no', 'Job')}
            {th('client', 'Client and site')}
            <th>Order no.</th>
            {th('val', 'Value')}
            {th('status', 'Status')}
            {th('target', 'Priority')}
            {th('sched', 'Scheduled')}
            {th('eng', 'Engineer(s)')}
          </tr>
        </thead>
        <tbody>
          {jobs.map((j) => (
            <JobRow
              key={j.id}
              job={j}
              now={now}
              selected={selected.has(j.id)}
              onToggle={props.onToggle}
              onRowClick={props.onRowClick}
              onStatusChange={props.onStatusChange}
            />
          ))}
        </tbody>
        <TotalsRow jobs={jobs} selected={selected} />
      </table>
    </div>
  );
}

/** Sum of Value for the ticked rows, or for every row shown when none are ticked. */
function TotalsRow({ jobs, selected }: { jobs: JobListItem[]; selected: Set<number> }) {
  if (!jobs.some((j) => j.value)) return null;
  const ticked = jobs.filter((j) => selected.has(j.id));
  const use = ticked.length ? ticked : jobs;
  const total = use.reduce((sum, j) => sum + (j.value || 0), 0);
  return (
    <tfoot>
      <tr className="ltot">
        <td />
        <td>
          <b>{ticked.length ? `Total of ${ticked.length} ticked` : 'Total'}</b>
        </td>
        <td />
        <td />
        <td />
        <td className="c-val val num">
          <b className="num">{gbp(total)}</b>
        </td>
        <td />
        <td />
        <td />
        <td />
      </tr>
    </tfoot>
  );
}

type JobRowProps = Pick<JobsTableProps, 'onToggle' | 'onRowClick' | 'onStatusChange'> & {
  job: JobListItem;
  now: number;
  selected: boolean;
};

/** Stops clicks in interactive cells from also opening the job. */
const stop = (e: MouseEvent) => e.stopPropagation();

function JobRow({ job: j, now, selected, onToggle, onRowClick, onStatusChange }: JobRowProps) {
  const type = j.type === 'QUOTE' ? null : JOB_TYPES[j.type];
  const ref = realOrderRef(j);

  const click = (e: MouseEvent<HTMLTableRowElement>) => {
    if (e.shiftKey) window.getSelection()?.removeAllRanges();
    onRowClick({ id: j.id, ctrl: e.ctrlKey || e.metaKey, shift: e.shiftKey });
  };
  const key = (e: KeyboardEvent<HTMLTableRowElement>) => {
    if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    onRowClick({ id: j.id, ctrl: false, shift: false });
  };

  return (
    <tr
      className={selected ? 'sel' : undefined}
      tabIndex={0}
      onClick={click}
      onKeyDown={key}
      // Shift-click would otherwise select the text between rows.
      onMouseDown={(e) => e.shiftKey && e.preventDefault()}
    >
      <td className="c-ck" onClick={stop}>
        <input
          type="checkbox"
          checked={selected}
          onClick={(e) => {
            // Read shift from the click; onChange doesn't carry it.
            e.stopPropagation();
            onToggle(j.id, { shift: e.shiftKey });
          }}
          onChange={() => {}}
          aria-label={`Select job ${j.jobNumber}`}
        />
      </td>
      <td className="c-type">{type && <span className={`ttag ${type.cls}`}>{type.label}</span>}</td>
      <td className="c-no">
        <div className="jt">
          <b className="num">{j.jobNumber}</b>
          {j.name && (
            <>
              <span className="sep">·</span>
              <span className="nm">{j.name}</span>
            </>
          )}
        </div>
        <JobFlags job={j} />
      </td>
      <td className="c-cl cl">
        <b>{j.client.name}</b>
        <small>
          {j.site.name}
          {j.site.postcode ? `, ${j.site.postcode}` : ''}
        </small>
      </td>
      <td className="c-ord ord" title={j.orderRef ?? undefined}>
        {ref}
      </td>
      <td className="c-val val num">{j.value ? gbp(j.value) : ''}</td>
      <td className="c-st" onClick={stop}>
        <StatusPill
          status={j.status}
          subStatus={j.subStatus}
          onChange={(status, sub) => onStatusChange(j, status, sub)}
        />
      </td>
      <td className="c-pri">
        <PriorityCell job={j} now={now} />
      </td>
      <td className="c-sch sch">
        {j.scheduledAt && (
          <>
            <b>{dmy(j.scheduledAt)}</b>
            <small>{hm(j.scheduledAt)}</small>
          </>
        )}
      </td>
      <td className="c-eng">
        <EngineerStack engineers={jobEngineers(j)} />
      </td>
    </tr>
  );
}
