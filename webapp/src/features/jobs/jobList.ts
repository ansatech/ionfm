/**
 * Pure list logic for the Jobs page, ported from the prototype's
 * filtered(), jobFOK(), ATTN, light(), cdText() and priCell().
 */
import type { JobStatus, JobType } from '../../types/api';
import { OPEN_STATUSES, STATUSES } from './jobMeta';
import type { JobEngineer, JobListItem } from './types';

export type ListType = 'ALL' | Exclude<JobType, 'QUOTE'>;
export type SourceKey = 'auto' | 'po' | 'extra' | 'ret';
export type AttnKey = 'overdue' | 'rams' | 'ppm';
export type SortKey = 'type' | 'no' | 'client' | 'val' | 'status' | 'target' | 'sched' | 'eng';

export type JobFilters = {
  tab: JobStatus | 'ALL';
  sub: string;
  attn: AttnKey | '';
  type: ListType;
  q: string;
  clients: string[]; // client ids
  engineers: string[]; // engineer ids, or 'none' for unassigned
  sources: SourceKey[];
  sort: SortKey;
  dir: 1 | -1;
};

const DAY = 86_400_000;

const ms = (iso: string | null) => (iso ? new Date(iso).getTime() : null);

export const isOpen = (j: JobListItem) => OPEN_STATUSES.includes(j.status);

/** Assigned engineers plus anyone with a visit, without duplicates, in that order. */
export function jobEngineers(j: JobListItem): JobEngineer[] {
  const seen = new Map<number, JobEngineer>();
  for (const a of j.assignments) if (!seen.has(a.engineerId)) seen.set(a.engineerId, a.engineer);
  for (const v of j.visits) if (!seen.has(v.engineerId)) seen.set(v.engineerId, v.engineer);
  return [...seen.values()];
}

/** Open, has a target, and the target has passed. */
export const isOverdue = (j: JobListItem, now: number) => {
  const t = ms(j.targetAt);
  return isOpen(j) && !j.noTarget && t !== null && t < now;
};

export const ATTENTION: {
  key: AttnKey;
  label: (n: number) => string;
  sub: string;
  test: (j: JobListItem, now: number) => boolean;
}[] = [
  {
    key: 'overdue',
    label: (n) => (n === 1 ? 'Job overdue' : 'Jobs overdue'),
    sub: 'Past their priority deadline and not yet complete',
    test: isOverdue,
  },
  {
    key: 'rams',
    label: () => 'RAMS outstanding',
    sub: 'RAMS needed before the engineer can attend',
    test: (j) => j.ramsRequired && !j.ramsSent && isOpen(j),
  },
  {
    key: 'ppm',
    label: () => 'PPMs auto-logged',
    sub: 'Logged 14 days before due, last 7 days',
    // The API has no separate "auto-logged at" time, so creation time stands in for it.
    test: (j, now) => j.autoLogged && isOpen(j) && now - new Date(j.createdAt).getTime() <= 7 * DAY,
  },
];

/** Type and dropdown filters that apply to counts as well as rows (the prototype's fOK). */
export function passesSideFilters(j: JobListItem, f: JobFilters): boolean {
  if (f.type !== 'ALL' && j.type !== f.type) return false;
  if (f.clients.length && !f.clients.includes(String(j.client.id))) return false;
  if (
    f.sources.length &&
    !f.sources.some((k) =>
      k === 'auto' ? j.autoLogged : k === 'po' ? j.awaitingPo : k === 'extra' ? j.extraWorks : j.returnVisit,
    )
  )
    return false;
  if (f.engineers.length) {
    const ids = jobEngineers(j).map((e) => String(e.id));
    if (!f.engineers.some((k) => (k === 'none' ? ids.length === 0 : ids.includes(k)))) return false;
  }
  return true;
}

function matchesSearch(j: JobListItem, q: string): boolean {
  const hay = [
    `job-${j.jobNumber}`,
    j.jobNumber,
    j.name,
    j.client.name,
    j.site.name,
    j.site.postcode,
    j.orderRef,
    j.description,
    j.category,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return hay.includes(q);
}

const STATUS_ORDER = Object.fromEntries(STATUSES.map((s, i) => [s.key, i])) as Record<JobStatus, number>;
const TYPE_LABEL_ORDER: Record<JobType, string> = {
  CALL: 'Call-out',
  SERVICE: 'PPM',
  PROJECT: 'Project',
  INSTALL: 'Installation',
  QUOTE: 'Quote',
};

function sortValue(j: JobListItem, key: SortKey): number | string {
  switch (key) {
    case 'val':
      return j.value || 0;
    case 'sched':
      return ms(j.scheduledAt) ?? 9e15;
    case 'target':
      // Open jobs first, then by target time.
      return (isOpen(j) ? 0 : 1e15) + (ms(j.targetAt) ?? 9e14);
    case 'client':
      return `${j.client.name} ${j.site.name}`.toLowerCase();
    case 'type':
      return TYPE_LABEL_ORDER[j.type] + String(1e6 - j.jobNumber);
    case 'status':
      return String(STATUS_ORDER[j.status]).padStart(2, '0') + (j.subStatus ?? '');
    case 'eng': {
      const names = jobEngineers(j).map((e) => e.name);
      return names.length ? names.join(',') : '~';
    }
    case 'no':
    default:
      return j.jobNumber;
  }
}

/** The rows to show, filtered and sorted as the prototype does. */
export function filterJobs(jobs: JobListItem[], f: JobFilters, now: number): JobListItem[] {
  const q = f.q.trim().toLowerCase();
  const attn = f.attn ? ATTENTION.find((a) => a.key === f.attn) : undefined;
  const list = jobs.filter((j) => {
    if (attn) {
      if (!attn.test(j, now)) return false;
    } else if (f.tab === 'ALL') {
      if (j.status === 'ARCHIVED' && !q) return false;
    } else if (j.status !== f.tab) return false;
    if (!attn && f.sub && j.subStatus !== f.sub) return false;
    if (!passesSideFilters(j, f)) return false;
    if (q && !matchesSearch(j, q)) return false;
    return true;
  });
  return list.sort((a, b) => {
    const x = sortValue(a, f.sort);
    const y = sortValue(b, f.sort);
    return (x > y ? 1 : x < y ? -1 : 0) * f.dir;
  });
}

/** Tab counts, respecting the type and dropdown filters (not search or attention). */
export function statusCounts(jobs: JobListItem[], f: JobFilters): Record<JobStatus | 'ALL', number> {
  const counts = Object.fromEntries(STATUSES.map((s) => [s.key, 0])) as Record<JobStatus | 'ALL', number>;
  counts.ALL = 0;
  for (const j of jobs) {
    if (!passesSideFilters(j, f)) continue;
    counts[j.status] += 1;
    if (j.status !== 'ARCHIVED') counts.ALL += 1;
  }
  return counts;
}

/* ---------- priority / SLA ---------- */

export type Light = 'green' | 'amber' | 'red' | 'over';

/** Traffic light for an open job with a target: share of the time window left. */
export function slaLight(j: JobListItem, now: number): Light | null {
  const t = ms(j.targetAt);
  if (!isOpen(j) || j.noTarget || t === null) return null;
  const created = new Date(j.createdAt).getTime();
  const total = Math.max(1, t - created);
  const left = t - now;
  const frac = left / total;
  return left < 0 ? 'over' : frac < 0.2 ? 'red' : frac < 0.5 ? 'amber' : 'green';
}

/** "3h 05m left", "2d 4h overdue". */
export function countdownText(targetIso: string, now: number): string {
  const left = new Date(targetIso).getTime() - now;
  const m = Math.abs(left) / 60_000;
  let t: string;
  if (m < 60) t = `${Math.round(m)}m`;
  else if (m < 1440) {
    const h = Math.floor(m / 60);
    t = `${h}h ${String(Math.round(m % 60)).padStart(2, '0')}m`;
  } else {
    t = `${Math.floor(m / 1440)}d ${Math.round((m % 1440) / 60)}h`;
  }
  return left < 0 ? `${t} overdue` : `${t} left`;
}

/** Whole days from today to the given date (negative when past). */
export function daysUntil(iso: string, now: number): number {
  const startOfDay = (x: number) => {
    const d = new Date(x);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  };
  return Math.round((startOfDay(new Date(iso).getTime()) - startOfDay(now)) / DAY);
}

/** Whether a closed job finished by its target. */
export function targetMet(j: JobListItem): boolean {
  const done = ms(j.completedAt);
  const t = ms(j.targetAt);
  return done !== null && t !== null && done <= t;
}

/** Order refs that are placeholders rather than a real client order number. */
const NOT_A_REF = /^(Email request|Contract|Awaiting PO|None)$/;

export const realOrderRef = (j: JobListItem) => (j.orderRef && !NOT_A_REF.test(j.orderRef) ? j.orderRef : null);

/* ---------- formatting ---------- */

/** dd/mm/yy, or "Not yet". */
export function dmy(iso: string | null): string {
  if (!iso) return 'Not yet';
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getFullYear()).slice(2)}`;
}

export const hm = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

export const gbp = (v: number) =>
  `£${v.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
