import type { ComponentType } from 'react';
import { AppShell } from '../components/layout/AppShell';
import {
  InvoicesPage,
  MIGRATED_COMMERCIAL_ROUTES,
  PurchaseOrdersPage,
  QuotesPage,
  StockPage,
} from '../features/commercial';
import {
  AssetsPage,
  FormsPage,
  MIGRATED_COMPLIANCE_ROUTES,
} from '../features/compliance';
import {
  ClientsPage,
  EngineersPage,
  MIGRATED_DIRECTORY_ROUTES,
  SitesPage,
  SubcontractorsPage,
  SuppliersPage,
} from '../features/directory';
import {
  DashboardPage,
  InboxPage,
  JobReportsPage,
  JobsPage,
  MIGRATED_OPERATIONS_ROUTES,
  ReportsPage,
  SchedulePage,
  TrackerPage,
} from '../features/operations';
import type { RouteSlug } from './routes';
import { WorkspaceProvider } from '../store/WorkspaceProvider';
import { useWorkspace } from '../store/workspaceStore';
import type { AuthUser } from '../types';

interface AppRouterProps {
  user: AuthUser;
  onLogout: () => void;
}

const MIGRATED_PAGES: Partial<Record<RouteSlug, ComponentType>> = {
  clients: ClientsPage,
  sites: SitesPage,
  suppliers: SuppliersPage,
  subs: SubcontractorsPage,
  engineers: EngineersPage,
  stock: StockPage,
  pos: PurchaseOrdersPage,
  quotes: QuotesPage,
  invoices: InvoicesPage,
  assets: AssetsPage,
  forms: FormsPage,
  dashboard: DashboardPage,
  inbox: InboxPage,
  reports: ReportsPage,
  tracker: TrackerPage,
  jreports: JobReportsPage,
  jobs: JobsPage,
  schedule: SchedulePage,
};

const ALL_REACT_ROUTES: readonly RouteSlug[] = [
  ...MIGRATED_DIRECTORY_ROUTES,
  ...MIGRATED_COMMERCIAL_ROUTES,
  ...MIGRATED_COMPLIANCE_ROUTES,
  ...MIGRATED_OPERATIONS_ROUTES,
];

function HybridWorkspaceShell() {
  const { activeRoute, hasLegacySubView } = useWorkspace();
  const ActivePage = !hasLegacySubView ? MIGRATED_PAGES[activeRoute] : undefined;

  return <AppShell reactContent={ActivePage ? <ActivePage /> : undefined} />;
}

/** Coordinates the authenticated workspace shell, hybrid React/legacy routing, and backend hydration. */
export function AppRouter({ user, onLogout }: AppRouterProps) {
  return (
    <WorkspaceProvider
      user={user}
      onLogout={onLogout}
      reactOwnedRoutes={ALL_REACT_ROUTES}
    >
      <HybridWorkspaceShell />
    </WorkspaceProvider>
  );
}
