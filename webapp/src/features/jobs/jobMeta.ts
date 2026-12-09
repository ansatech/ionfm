import type { IconName } from '../../components/ui/Icon';
import type { JobStatus, JobType } from '../../types/api';

/** Colours and labels per status, from the prototype's STATUS table. */
export type StatusMeta = {
  key: JobStatus;
  label: string;
  /** Dot colour */
  c: string;
  bg: string;
  ink: string;
  subs?: string[];
};

export const STATUSES: StatusMeta[] = [
  { key: 'NEW', label: 'New', c: '#9AA19A', bg: '#EFF0EE', ink: '#4C514B' },
  {
    key: 'ALLOCATED',
    label: 'Allocated',
    c: '#8EC044',
    bg: '#EEF6E2',
    ink: '#3F6614',
    subs: ['Awaiting contractor ETA'],
  },
  { key: 'PROGRESS', label: 'In progress', c: '#3D7CC0', bg: '#E3EEF8', ink: '#24527F' },
  {
    key: 'PARTS',
    label: 'Return required',
    c: '#E39B2D',
    bg: '#FFF2DD',
    ink: '#8A5208',
    subs: ['No access', 'Parts required', 'Quote required', 'Follow-up required'],
  },
  { key: 'COMPLETED', label: 'Complete', c: '#2E9A5B', bg: '#E3F4EA', ink: '#1C6B3D' },
  {
    key: 'REQINV',
    label: 'Requires invoice',
    c: '#7A62C2',
    bg: '#F0EBFA',
    ink: '#5A4596',
    subs: ['Awaiting authorisation', 'Awaiting purchase order'],
  },
  { key: 'INVOICED', label: 'Invoiced', c: '#545454', bg: '#ECEEEB', ink: '#2F3133' },
  { key: 'ARCHIVED', label: 'Archived', c: '#C3C7BF', bg: '#F3F4F1', ink: '#74786F' },
];

export const STATUS_BY_KEY = Object.fromEntries(STATUSES.map((s) => [s.key, s])) as Record<JobStatus, StatusMeta>;

/** Sub-status pill styling (short label `a`), from the prototype's SUBST table. */
export const SUB_STATUS: Record<string, { a: string; c: string; bg: string; ink: string }> = {
  'Quote required': { a: 'Quote req.', c: '#7A62C2', bg: '#F0EBFA', ink: '#5A4596' },
  'Follow-up required': { a: 'Follow-up', c: '#E39B2D', bg: '#FFF2DD', ink: '#8A5208' },
  'No access': { a: 'No access', c: '#D64545', bg: '#FCEBEA', ink: '#A92F2F' },
  'Parts required': { a: 'Parts req.', c: '#E39B2D', bg: '#FFF2DD', ink: '#8A5208' },
  'Awaiting contractor ETA': { a: 'Awaiting ETA', c: '#E39B2D', bg: '#FFF2DD', ink: '#8A5208' },
  'Awaiting authorisation': { a: 'Awaiting auth.', c: '#7A62C2', bg: '#F0EBFA', ink: '#5A4596' },
  'Awaiting purchase order': { a: 'Awaiting PO', c: '#C2557A', bg: '#FBE8EF', ink: '#8E3456' },
};

export const OPEN_STATUSES: JobStatus[] = ['NEW', 'ALLOCATED', 'PROGRESS', 'PARTS'];

/** Type labels; `cls` is the prototype's lower-case key used by `.ttag` styles. */
export const JOB_TYPES: Record<
  Exclude<JobType, 'QUOTE'>,
  { label: string; filterLabel: string; icon: IconName; cls: string }
> = {
  CALL: { label: 'Call-out', filterLabel: 'Call-outs', icon: 'bolt', cls: 'call' },
  SERVICE: { label: 'PPM', filterLabel: 'PPM', icon: 'shield', cls: 'service' },
  PROJECT: { label: 'Project', filterLabel: 'Projects', icon: 'client', cls: 'project' },
  INSTALL: { label: 'Installation', filterLabel: 'Installations', icon: 'asset', cls: 'install' },
};

/** Priority labels by number, from the prototype's PRI table. */
export const PRIORITIES: Record<number, { label: string }> = {
  1: { label: '2 Hour' },
  2: { label: '4 Hour' },
  3: { label: '24 Hour' },
  4: { label: '3 Day' },
  5: { label: '10 Day' },
  6: { label: '30 Day' },
  7: { label: 'Planned' },
};

export const priorityLabel = (p: number) => PRIORITIES[p]?.label ?? `P${p}`;
