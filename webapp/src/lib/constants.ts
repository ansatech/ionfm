export type JobStatus =
  | 'NEW'
  | 'ALLOCATED'
  | 'PROGRESS'
  | 'PARTS'
  | 'COMPLETED'
  | 'REQINV'
  | 'INVOICED'
  | 'ARCHIVED';

export type JobType = 'CALL' | 'SERVICE' | 'PROJECT' | 'INSTALL' | 'QUOTE';

export const STATUS_META: Record<
  JobStatus,
  { label: string; short: string; color: string; bg: string; ink: string; subs?: string[] }
> = {
  NEW: { label: 'New', short: 'New', color: '#9AA19A', bg: '#EFF0EE', ink: '#4C514B' },
  ALLOCATED: {
    label: 'Allocated',
    short: 'Allocated',
    color: '#8EC044',
    bg: '#EEF6E2',
    ink: '#3F6614',
    subs: ['Awaiting contractor ETA'],
  },
  PROGRESS: { label: 'In progress', short: 'In progress', color: '#3D7CC0', bg: '#E3EEF8', ink: '#24527F' },
  PARTS: {
    label: 'Return required',
    short: 'Return req.',
    color: '#E39B2D',
    bg: '#FFF2DD',
    ink: '#8A5208',
    subs: ['No access', 'Parts required', 'Quote required', 'Follow-up required'],
  },
  COMPLETED: { label: 'Complete', short: 'Complete', color: '#2E9A5B', bg: '#E3F4EA', ink: '#1C6B3D' },
  REQINV: {
    label: 'Requires invoice',
    short: 'Req. invoice',
    color: '#7A62C2',
    bg: '#F0EBFA',
    ink: '#5A4596',
    subs: ['Awaiting authorisation', 'Awaiting purchase order'],
  },
  INVOICED: { label: 'Invoiced', short: 'Invoiced', color: '#545454', bg: '#ECEEEB', ink: '#2F3133' },
  ARCHIVED: { label: 'Archived', short: 'Archived', color: '#A9ADA4', bg: '#F5F6F3', ink: '#74786F' },
};

export const STATUS_ORDER: JobStatus[] = [
  'NEW',
  'ALLOCATED',
  'PROGRESS',
  'PARTS',
  'COMPLETED',
  'REQINV',
  'INVOICED',
  'ARCHIVED',
];

export const TYPE_META: Record<JobType, { label: string; badgeClass: string }> = {
  CALL: { label: 'Call-out', badgeClass: 'bg-rose-50 text-rose-700 border-rose-200' },
  SERVICE: { label: 'PPM', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  PROJECT: { label: 'Project', badgeClass: 'bg-sky-50 text-sky-700 border-sky-200' },
  INSTALL: { label: 'Installation', badgeClass: 'bg-violet-50 text-violet-700 border-violet-200' },
  QUOTE: { label: 'Quote', badgeClass: 'bg-amber-50 text-amber-700 border-amber-200' },
};

export const PRIORITY_META: Record<number, { label: string; cls: string }> = {
  1: { label: '2 Hour', cls: 'bg-[#FCEBEA] text-[#A92F2F] border-[#F2C4C1]' },
  2: { label: '4 Hour', cls: 'bg-[#FFF2DD] text-[#8A5208] border-[#F3D3A0]' },
  3: { label: '24 Hour', cls: 'bg-[#E3EEF8] text-[#24527F] border-[#BDD6EE]' },
  4: { label: '3 Day', cls: 'bg-[#EEF6E2] text-[#3F6614] border-[#CFE5AE]' },
  5: { label: '10 Day', cls: 'bg-[#F5F6F3] text-[#545454] border-[#E1E4DE]' },
  6: { label: '30 Day', cls: 'bg-[#F5F6F3] text-[#74786F] border-[#E1E4DE]' },
  7: { label: 'Planned', cls: 'bg-[#F0EBFA] text-[#5A4596] border-[#D8CEF2]' },
};

export const CATEGORIES = [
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

export interface NavGroup {
  heading: string | null;
  items: { key: string; label: string; path: string; phase2?: boolean }[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    heading: null,
    items: [
      { key: 'dashboard', label: 'Dashboard', path: '/' },
      { key: 'inbox', label: 'Inbox', path: '/inbox' },
      { key: 'jobs', label: 'Jobs', path: '/jobs' },
      { key: 'jreports', label: 'Job reports', path: '/job-reports', phase2: true },
      { key: 'schedule', label: 'Schedule', path: '/schedule', phase2: true },
      { key: 'quotes', label: 'Quotes', path: '/quotes', phase2: true },
    ],
  },
  {
    heading: 'Compliance',
    items: [
      { key: 'assets', label: 'Assets & PPM', path: '/assets', phase2: true },
      { key: 'forms', label: 'Forms', path: '/forms', phase2: true },
    ],
  },
  {
    heading: 'Purchasing',
    items: [
      { key: 'pos', label: 'Purchase orders', path: '/purchase-orders', phase2: true },
      { key: 'suppliers', label: 'Suppliers', path: '/suppliers', phase2: true },
      { key: 'stock', label: 'Van stock', path: '/stock', phase2: true },
    ],
  },
  {
    heading: 'Money',
    items: [
      { key: 'invoices', label: 'Invoices', path: '/invoices', phase2: true },
      { key: 'reports', label: 'Reports', path: '/reports', phase2: true },
    ],
  },
  {
    heading: 'People',
    items: [
      { key: 'engineers', label: 'Engineers', path: '/engineers' },
      { key: 'subs', label: 'Subcontractors', path: '/subcontractors' },
      { key: 'tracker', label: 'Tracker', path: '/tracker', phase2: true },
      { key: 'clients', label: 'Clients', path: '/clients' },
      { key: 'sites', label: 'Sites', path: '/sites' },
    ],
  },
];

export function formatGBP(v: number): string {
  return '£' + Number(v || 0).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function formatDateShort(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: '2-digit' });
}

export function formatDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}
