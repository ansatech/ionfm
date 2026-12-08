import type { RouteSlug } from '../../routes/routes';

export { DashboardPage } from './DashboardPage';
export { InboxPage } from './InboxPage';
export { JobReportsPage } from './JobReportsPage';
export { JobsPage } from './JobsPage';
export { ReportsPage } from './ReportsPage';
export { SchedulePage } from './SchedulePage';
export { TrackerPage } from './TrackerPage';

export const MIGRATED_OPERATIONS_ROUTES: readonly RouteSlug[] = [
  'dashboard',
  'inbox',
  'reports',
  'tracker',
  'jreports',
  'jobs',
  'schedule',
];
