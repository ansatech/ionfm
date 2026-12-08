export const ROUTE_SLUGS = {
  dashboard: 'dashboard',
  inbox: 'inbox',
  jobs: 'jobs',
  jreports: 'jreports',
  schedule: 'schedule',
  quotes: 'quotes',
  assets: 'assets',
  forms: 'forms',
  pos: 'pos',
  suppliers: 'suppliers',
  stock: 'stock',
  invoices: 'invoices',
  reports: 'reports',
  engineers: 'engineers',
  subs: 'subs',
  tracker: 'tracker',
  clients: 'clients',
  sites: 'sites',
} as const;

export type RouteSlug = (typeof ROUTE_SLUGS)[keyof typeof ROUTE_SLUGS];

export const VALID_ROUTE_SLUGS = new Set<string>(Object.values(ROUTE_SLUGS));

export function parseSlugFromLocation(pathname = window.location.pathname): RouteSlug {
  const segment = pathname.replace(/^\/+|\/+$/g, '').split('/')[0] || '';
  return VALID_ROUTE_SLUGS.has(segment) ? (segment as RouteSlug) : ROUTE_SLUGS.jobs;
}
