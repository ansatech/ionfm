import type { ReactNode } from 'react';
import { createBrowserRouter, Navigate } from 'react-router';
import { AppShell } from '../components/layout/AppShell';
import { LoginPage } from '../features/auth/LoginPage';
import { RequireAuth } from '../features/auth/RequireAuth';
import { JobsPage } from '../features/jobs/JobsPage';
import { ComingSoonPage } from '../features/placeholder/ComingSoonPage';
import { DEFAULT_PATH, PAGES, type PageKey } from './navigation';

/** Pages that have been ported. Every other sidebar page shows a placeholder. */
const PORTED: Partial<Record<PageKey, ReactNode>> = {
  jobs: <JobsPage />,
};

const pageRoutes = (Object.keys(PAGES) as PageKey[]).map((key) => ({
  path: PAGES[key].path,
  element: PORTED[key] ?? <ComingSoonPage page={key} />,
}));

/** Pages reached from inside other pages rather than the sidebar. */
const innerRoutes = [
  {
    path: '/jobs/new',
    element: (
      <ComingSoonPage
        title="New job"
        plan={['Read a works order email or PDF into job fields', 'Client, site, contacts and priority', 'Book the first visit']}
      />
    ),
  },
  {
    path: '/jobs/:jobNumber',
    element: (
      <ComingSoonPage
        title="Job"
        plan={['Job details, visits and schedule', 'Costs, materials and purchase orders', 'Documents, reports and invoicing']}
      />
    ),
  },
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
