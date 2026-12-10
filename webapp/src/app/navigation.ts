import type { IconName } from '../components/ui/Icon';

/**
 * Sidebar structure and page metadata, from the prototype's NAV and PLACE
 * tables. `path` is the route; `key` is the prototype's page id.
 */
export type PageKey =
  | 'dashboard'
  | 'inbox'
  | 'jobs'
  | 'jreports'
  | 'schedule'
  | 'quotes'
  | 'assets'
  | 'forms'
  | 'pos'
  | 'suppliers'
  | 'stock'
  | 'invoices'
  | 'reports'
  | 'engineers'
  | 'subs'
  | 'tracker'
  | 'clients'
  | 'sites';

export type PageDef = {
  key: PageKey;
  label: string;
  path: string;
  icon: IconName;
  /** What the page will cover, shown on its placeholder until it is ported. */
  plan: string[];
};

export const PAGES: Record<PageKey, PageDef> = {
  dashboard: {
    key: 'dashboard',
    label: 'Dashboard',
    path: '/dashboard',
    icon: 'dash',
    plan: [
      'Jobs not scheduled or completed by their target date',
      'Services due this week and awaiting PO',
      'Engineer utilisation and job P&L (directors and office only)',
    ],
  },
  inbox: {
    key: 'inbox',
    label: 'Inbox',
    path: '/inbox',
    icon: 'inbox',
    plan: [
      'Shared ION inbox with works orders from each client',
      'AI-drafted job beside the PDF to check and confirm',
      'Create job, create quote, or link to an existing job',
    ],
  },
  jobs: {
    key: 'jobs',
    label: 'Jobs',
    path: '/jobs',
    icon: 'jobs',
    plan: ['Jobs list with status tabs, filters and search', 'SLA countdown by priority', 'Bulk status changes'],
  },
  jreports: {
    key: 'jreports',
    label: 'Job reports',
    path: '/job-reports',
    icon: 'form',
    plan: ['Engineer visit reports to review', 'Send reports to clients'],
  },
  schedule: {
    key: 'schedule',
    label: 'Schedule',
    path: '/schedule',
    icon: 'cal',
    plan: [
      'Engineer day view',
      'Select several jobs and move them together',
      'RAMS check before a job can be scheduled',
    ],
  },
  quotes: {
    key: 'quotes',
    label: 'Quotes',
    path: '/quotes',
    icon: 'quote',
    plan: ['QU-### numbering', 'Convert an accepted quote to a job'],
  },
  assets: {
    key: 'assets',
    label: 'Assets & PPM',
    path: '/assets',
    icon: 'asset',
    plan: ['Asset register by site', 'Services due and overdue', 'Auto-created service jobs awaiting PO'],
  },
  forms: {
    key: 'forms',
    label: 'Forms',
    path: '/forms',
    icon: 'form',
    plan: [
      'Certificate templates built from ION’s current forms',
      'Multiple assets on extinguisher and PAT certificates',
    ],
  },
  pos: {
    key: 'pos',
    label: 'Purchase orders',
    path: '/purchase-orders',
    icon: 'po',
    plan: ['PO-### numbering', 'Raised by office or engineers inside a job'],
  },
  suppliers: {
    key: 'suppliers',
    label: 'Suppliers',
    path: '/suppliers',
    icon: 'sup',
    plan: ['CEF, Screwfix, Fortus and others', 'Catalogue upload'],
  },
  stock: {
    key: 'stock',
    label: 'Van stock',
    path: '/stock',
    icon: 'stock',
    plan: ['Stock per van and warehouse', 'Parts booked out to jobs', 'Low-stock alerts'],
  },
  invoices: {
    key: 'invoices',
    label: 'Invoices',
    path: '/invoices',
    icon: 'inv',
    plan: ['Raise ION#### invoices from Requires invoice', 'Sync to QuickBooks and mark payments'],
  },
  reports: {
    key: 'reports',
    label: 'Reports',
    path: '/reports',
    icon: 'dash',
    plan: [
      'Jobs completed and SLA met by priority, client and engineer',
      'Job value, costs and margin by month',
      'PPM due and overdue by site and asset',
    ],
  },
  engineers: {
    key: 'engineers',
    label: 'Staff',
    path: '/engineers',
    icon: 'eng',
    plan: ['Hourly rates, vans, licences and certificates with expiry alerts'],
  },
  subs: {
    key: 'subs',
    label: 'Subcontractors',
    path: '/subcontractors',
    icon: 'sup',
    plan: ['Trades, rates and insurance expiry', 'Subcontractor works orders'],
  },
  tracker: {
    key: 'tracker',
    label: 'Tracker',
    path: '/tracker',
    icon: 'van',
    plan: ['Van route replay for a day', 'Arrive and leave times at each job postcode, hours and labour cost'],
  },
  clients: {
    key: 'clients',
    label: 'Clients',
    path: '/clients',
    icon: 'client',
    plan: ['Invoice rules per client: refs, invoice email, CIS', 'Sites with access notes and hours'],
  },
  sites: {
    key: 'sites',
    label: 'Sites',
    path: '/sites',
    icon: 'pin',
    plan: ['Site details, access notes and hours', 'Assets and job history per site'],
  },
};

/** One sidebar entry: a page, or the "Team and suppliers" fly-out group. */
export type NavEntry =
  { kind: 'page'; key: PageKey } | { kind: 'group'; label: string; icon: IconName; keys: PageKey[] };

export type NavSection = { heading: string | null; entries: NavEntry[] };

const page = (key: PageKey): NavEntry => ({ kind: 'page', key });

/**
 * The prototype's final sidebar. Staff, Subcontractors and Suppliers are folded into one
 * "Team and suppliers" fly-out. Inbox, Job reports (now a top-bar button), Forms and Van stock
 * (now a tab on Staff) are out of the menu, though their pages still exist.
 */
export const NAV: NavSection[] = [
  { heading: null, entries: [page('dashboard'), page('jobs'), page('quotes'), page('schedule'), page('assets')] },
  { heading: 'Money', entries: [page('invoices'), page('pos')] },
  {
    heading: 'People',
    entries: [
      { kind: 'group', label: 'Team and suppliers', icon: 'eng', keys: ['engineers', 'subs', 'suppliers'] },
      page('clients'),
      page('sites'),
      page('tracker'),
    ],
  },
  { heading: 'Office', entries: [page('reports')] },
];

/** Sidebar counts: the prototype's sample figures until the pages are wired to data. */
export const NAV_BADGE: Partial<Record<PageKey, number>> = { jobs: 30, quotes: 1, assets: 14, invoices: 2 };

export const DEFAULT_PATH = PAGES.dashboard.path;
