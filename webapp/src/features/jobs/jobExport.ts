import { downloadCsv } from '../../lib/csv';
import { JOB_TYPES, priorityLabel, STATUS_BY_KEY } from './jobMeta';
import { dmy, gbp, hm, jobEngineers, realOrderRef } from './jobList';
import type { JobListItem } from './types';

const HEAD = [
  'Type',
  'Job',
  'Client and site',
  'Order no.',
  'Value',
  'Status',
  'Priority',
  'Due',
  'Scheduled',
  'Engineer(s)',
];

function row(j: JobListItem): string[] {
  const site = [j.site.name, j.site.postcode].filter(Boolean).join(', ');
  return [
    j.type === 'QUOTE' ? 'Quote' : JOB_TYPES[j.type].label,
    j.name ? `${j.jobNumber} · ${j.name}` : String(j.jobNumber),
    `${j.client.name}; ${site}`,
    realOrderRef(j) ?? '',
    j.value ? gbp(j.value) : '',
    j.subStatus || STATUS_BY_KEY[j.status].label,
    j.type === 'SERVICE' ? 'PPM' : priorityLabel(j.priority),
    j.targetAt ? `${dmy(j.targetAt)} ${hm(j.targetAt)}` : '',
    j.scheduledAt ? `${dmy(j.scheduledAt)} ${hm(j.scheduledAt)}` : '',
    jobEngineers(j)
      .map((e) => e.name)
      .join(', '),
  ];
}

/** Download the given jobs as "Jobs.csv" (or "Jobs selected.csv"). Returns the file name. */
export function exportJobs(jobs: JobListItem[], selectedOnly: boolean): string {
  const name = `Jobs${selectedOnly ? ' selected' : ''}.csv`;
  downloadCsv(name, HEAD, jobs.map(row));
  return name;
}
