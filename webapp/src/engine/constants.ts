export interface StatusMeta {
  k: string;
  l: string;
  c: string;
  bg: string;
  ink: string;
  subs?: readonly string[];
}

export interface SubStatusMeta {
  a: string;
  c: string;
  bg: string;
  ink: string;
}

export interface JobTypeMeta {
  l: string;
  i: string;
}

export interface PriorityMeta {
  l: string;
  h: number | null;
  sla: string;
}

export const STATUS: readonly StatusMeta[] = [
  { k: 'new', l: 'New', c: '#9AA19A', bg: '#EFF0EE', ink: '#4C514B' },
  {
    k: 'allocated',
    l: 'Allocated',
    c: '#8EC044',
    bg: '#EEF6E2',
    ink: '#3F6614',
    subs: ['Awaiting contractor ETA'],
  },
  { k: 'progress', l: 'In progress', c: '#3D7CC0', bg: '#E3EEF8', ink: '#24527F' },
  {
    k: 'parts',
    l: 'Return required',
    c: '#E39B2D',
    bg: '#FFF2DD',
    ink: '#8A5208',
    subs: ['No access', 'Parts required', 'Quote required', 'Follow-up required'],
  },
  { k: 'completed', l: 'Complete', c: '#2E9A5B', bg: '#E3F4EA', ink: '#1C6B3D' },
  {
    k: 'reqinv',
    l: 'Requires invoice',
    c: '#7A62C2',
    bg: '#F0EBFA',
    ink: '#5A4596',
    subs: ['Awaiting authorisation', 'Awaiting purchase order'],
  },
  { k: 'invoiced', l: 'Invoiced', c: '#545454', bg: '#ECEEEB', ink: '#2F3133' },
  { k: 'archived', l: 'Archived', c: '#C3C7BF', bg: '#F3F4F1', ink: '#74786F' },
];

export const SUBST: Record<string, SubStatusMeta> = {
  'Quote required': { a: 'Quote req.', c: '#7A62C2', bg: '#F0EBFA', ink: '#5A4596' },
  'Follow-up required': { a: 'Follow-up', c: '#E39B2D', bg: '#FFF2DD', ink: '#8A5208' },
  'No access': { a: 'No access', c: '#D64545', bg: '#FCEBEA', ink: '#A92F2F' },
  'Parts required': { a: 'Parts req.', c: '#E39B2D', bg: '#FFF2DD', ink: '#8A5208' },
  'Awaiting contractor ETA': { a: 'Awaiting ETA', c: '#E39B2D', bg: '#FFF2DD', ink: '#8A5208' },
  'Awaiting authorisation': { a: 'Awaiting auth.', c: '#7A62C2', bg: '#F0EBFA', ink: '#5A4596' },
  'Awaiting purchase order': { a: 'Awaiting PO', c: '#C2557A', bg: '#FBE8EF', ink: '#8E3456' },
};

export const SMAP: Record<string, StatusMeta> = Object.fromEntries(STATUS.map((s) => [s.k, s]));

export const OPEN_STATUSES: readonly string[] = ['new', 'allocated', 'progress', 'parts'];

export const JOB_TYPES: Record<string, JobTypeMeta> = {
  call: { l: 'Call-out', i: 'bolt' },
  service: { l: 'PPM', i: 'shield' },
  project: { l: 'Project', i: 'client' },
  install: { l: 'Installation', i: 'asset' },
  quote: { l: 'Quote', i: 'quote' },
};

export const isQuoteJob = (job: { type?: string } | null | undefined): boolean =>
  !!job && job.type === 'quote';

export const PRIORITY_MAP: Record<number, PriorityMeta> = {
  1: { l: '2 Hour', h: 2, sla: 'Due in 2 hours' },
  2: { l: '4 Hour', h: 4, sla: 'Due in 4 hours' },
  3: { l: '24 Hour', h: 24, sla: 'Due in 24 hours' },
  4: { l: '3 Day', h: 72, sla: 'Due in 3 days' },
  5: { l: '10 Day', h: 240, sla: 'Due in 10 days' },
  6: { l: '30 Day', h: 720, sla: 'Due in 30 days' },
  7: { l: 'Planned', h: null, sla: 'By target date' },
};

export const priChip = (priority: number, title = ''): string =>
  `<span class="prb p${priority}" ${title ? `title="${title}"` : ''}>${PRIORITY_MAP[priority]?.l ?? ''}</span>`;

export const JOB_CATEGORIES: readonly string[] = [
  'Fire alarm',
  'Emergency lighting',
  'Fire extinguishers',
  'Fire doors',
  'Roller shutters',
  'Industrial doors',
  'Automatic gates',
  'Power-operated doors',
  'Intruder alarm',
  'CCTV',
  'Access control',
  'Electrical',
  'PAT testing',
  'AOVs',
  'Automatic doors',
  'Electrical testing',
];

export const MONTH_NAMES: readonly string[] = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const DAY_NAMES: readonly string[] = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];
