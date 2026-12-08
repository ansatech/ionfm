import type { RouteSlug } from '../../routes/routes';

export { ClientsPage } from './ClientsPage';
export { SitesPage } from './SitesPage';
export { SuppliersPage } from './SuppliersPage';
export { SubcontractorsPage } from './SubcontractorsPage';
export { EngineersPage } from './EngineersPage';

export const MIGRATED_DIRECTORY_ROUTES: readonly RouteSlug[] = [
  'clients',
  'sites',
  'suppliers',
  'subs',
  'engineers',
];
