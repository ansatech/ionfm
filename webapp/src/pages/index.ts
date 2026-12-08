import { ROUTE_SLUGS, type RouteSlug } from '../routes/routes';

export interface PageMeta {
  slug: RouteSlug;
  title: string;
  section: 'core' | 'compliance' | 'purchasing' | 'money' | 'people';
}

export const PAGE_REGISTRY: Record<RouteSlug, PageMeta> = {
  [ROUTE_SLUGS.dashboard]: { slug: 'dashboard', title: 'Dashboard', section: 'core' },
  [ROUTE_SLUGS.inbox]: { slug: 'inbox', title: 'Inbox', section: 'core' },
  [ROUTE_SLUGS.jobs]: { slug: 'jobs', title: 'Jobs', section: 'core' },
  [ROUTE_SLUGS.jreports]: { slug: 'jreports', title: 'Job reports', section: 'core' },
  [ROUTE_SLUGS.schedule]: { slug: 'schedule', title: 'Schedule', section: 'core' },
  [ROUTE_SLUGS.quotes]: { slug: 'quotes', title: 'Quotes', section: 'core' },
  [ROUTE_SLUGS.assets]: { slug: 'assets', title: 'Assets & PPM', section: 'compliance' },
  [ROUTE_SLUGS.forms]: { slug: 'forms', title: 'Forms', section: 'compliance' },
  [ROUTE_SLUGS.pos]: { slug: 'pos', title: 'Purchase orders', section: 'purchasing' },
  [ROUTE_SLUGS.suppliers]: { slug: 'suppliers', title: 'Suppliers', section: 'purchasing' },
  [ROUTE_SLUGS.stock]: { slug: 'stock', title: 'Van stock', section: 'purchasing' },
  [ROUTE_SLUGS.invoices]: { slug: 'invoices', title: 'Invoices', section: 'money' },
  [ROUTE_SLUGS.reports]: { slug: 'reports', title: 'Reports', section: 'money' },
  [ROUTE_SLUGS.engineers]: { slug: 'engineers', title: 'Engineers', section: 'people' },
  [ROUTE_SLUGS.subs]: { slug: 'subs', title: 'Subcontractors', section: 'people' },
  [ROUTE_SLUGS.tracker]: { slug: 'tracker', title: 'Tracker', section: 'people' },
  [ROUTE_SLUGS.clients]: { slug: 'clients', title: 'Clients', section: 'people' },
  [ROUTE_SLUGS.sites]: { slug: 'sites', title: 'Sites', section: 'people' },
};
