import type { ReactNode } from 'react';
import { createBrowserRouter, Navigate } from 'react-router';
import { AppShell } from '../components/layout/AppShell';
import { LoginPage } from '../features/auth/LoginPage';
import { RequireAuth } from '../features/auth/RequireAuth';
import { JobPage } from '../features/jobs/job/JobPage';
import { JobsPage } from '../features/jobs/JobsPage';
import { NewJobPage } from '../features/jobs/new/NewJobPage';
import { ClientPage } from '../features/clients/ClientPage';
import { ClientsPage } from '../features/clients/ClientsPage';
import { ComingSoonPage } from '../features/placeholder/ComingSoonPage';
import { DashboardPage } from '../features/dashboard/DashboardPage';
import { TrackerPage } from '../features/tracker/TrackerPage';
import { AssetByTag, AssetPage } from '../features/assets/AssetPage';
import { FormsPage } from '../features/forms/FormsPage';
import { AssetsPage } from '../features/assets/AssetsPage';
import { PoPage } from '../features/pos/PoPage';
import { PosPage } from '../features/pos/PosPage';
import { SupplierPage, SuppliersPage } from '../features/people/Suppliers';
import { SubPage, SubsPage } from '../features/people/Subs';
import { EngineerPage, StaffPage } from '../features/people/Staff';
import { InboxPage } from '../features/inbox/InboxPage';
import { InvoicesPage } from '../features/invoices/InvoicesPage';
import { QuotesPage } from '../features/quotes/QuotesPage';
import { ReportsPage } from '../features/reports/ReportsPage';
import { SchedulePage } from '../features/schedule/SchedulePage';
import { SitePage } from '../features/sites/SitePage';
import { SitesPage } from '../features/sites/SitesPage';
import { JobReportsPage } from '../features/jobreports/JobReportsPage';
import { DEFAULT_PATH, PAGES, type PageKey } from './navigation';

/** Pages that have been ported. Every other sidebar page shows a placeholder. */
const PORTED: Partial<Record<PageKey, ReactNode>> = {
  dashboard: <DashboardPage />,
  inbox: <InboxPage />,
  jobs: <JobsPage />,
  schedule: <SchedulePage />,
  clients: <ClientsPage />,
  sites: <SitesPage />,
  quotes: <QuotesPage />,
  invoices: <InvoicesPage />,
  jreports: <JobReportsPage />,
  reports: <ReportsPage />,
  tracker: <TrackerPage />,
  assets: <AssetsPage />,
  forms: <FormsPage />,
  pos: <PosPage />,
  suppliers: <SuppliersPage />,
  subs: <SubsPage />,
  engineers: <StaffPage />,
  stock: <Navigate to="/engineers" replace />,
};

const pageRoutes = (Object.keys(PAGES) as PageKey[]).map((key) => ({
  path: PAGES[key].path,
  element: PORTED[key] ?? <ComingSoonPage page={key} />,
}));

/** Pages reached from inside other pages rather than the sidebar. */
const innerRoutes = [
  { path: '/jobs/new', element: <NewJobPage /> },
  { path: '/jobs/:jobNumber', element: <JobPage /> },
  { path: '/clients/:clientId', element: <ClientPage /> },
  { path: '/sites/:siteId', element: <SitePage /> },
  { path: '/assets/:assetId', element: <AssetPage /> },
  { path: '/a/:assetNo', element: <AssetByTag /> },
  { path: '/purchase-orders/:no', element: <PoPage /> },
  { path: '/suppliers/:supId', element: <SupplierPage /> },
  { path: '/subcontractors/:subId', element: <SubPage /> },
  { path: '/engineers/:engId', element: <EngineerPage /> },
];

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppShell />,
        children: [{ index: true, element: <Navigate to={DEFAULT_PATH} replace /> }, ...pageRoutes, ...innerRoutes],
      },
    ],
  },
  { path: '*', element: <Navigate to={DEFAULT_PATH} replace /> },
]);
