import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { WorkspaceProvider } from './context/WorkspaceContext';
import { AssetsPage } from './pages/AssetsPage';
import { ClientsPage } from './pages/ClientsPage';
import { DashboardPage } from './pages/DashboardPage';
import { EngineersPage } from './pages/EngineersPage';
import { FormsPage } from './pages/FormsPage';
import { InboxPage } from './pages/InboxPage';
import { InvoicesPage } from './pages/InvoicesPage';
import { JobDetailPage } from './pages/JobDetailPage';
import { JobReportsPage } from './pages/JobReportsPage';
import { JobsPage } from './pages/JobsPage';
import { LoginPage } from './pages/LoginPage';
import { NewJobPage } from './pages/NewJobPage';
import { PurchaseOrdersPage } from './pages/PurchaseOrdersPage';
import { QuotesPage } from './pages/QuotesPage';
import { RegisterPage } from './pages/RegisterPage';
import { ReportsPage } from './pages/ReportsPage';
import { SchedulePage } from './pages/SchedulePage';
import { SiteDetailPage } from './pages/SiteDetailPage';
import { SitesPage } from './pages/SitesPage';
import { StockPage } from './pages/StockPage';
import { SubcontractorsPage } from './pages/SubcontractorsPage';
import { SuppliersPage } from './pages/SuppliersPage';
import { TrackerPage } from './pages/TrackerPage';
import { UsersPage } from './pages/UsersPage';

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="p-8 text-sm text-[var(--muted)]">Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <WorkspaceProvider>
          <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/" element={<RequireAuth><DashboardPage /></RequireAuth>} />
          <Route path="/jobs" element={<RequireAuth><JobsPage /></RequireAuth>} />
          <Route path="/jobs/new" element={<RequireAuth><NewJobPage /></RequireAuth>} />
          <Route path="/jobs/:id" element={<RequireAuth><JobDetailPage /></RequireAuth>} />
          <Route path="/clients" element={<RequireAuth><ClientsPage /></RequireAuth>} />
          <Route path="/sites" element={<RequireAuth><SitesPage /></RequireAuth>} />
          <Route path="/sites/:id" element={<RequireAuth><SiteDetailPage /></RequireAuth>} />
          <Route path="/engineers" element={<RequireAuth><EngineersPage /></RequireAuth>} />
          <Route path="/subcontractors" element={<RequireAuth><SubcontractorsPage /></RequireAuth>} />
          <Route path="/users" element={<RequireAuth><UsersPage /></RequireAuth>} />
          <Route path="/inbox" element={<RequireAuth><InboxPage /></RequireAuth>} />
          <Route path="/job-reports" element={<RequireAuth><JobReportsPage /></RequireAuth>} />
          <Route path="/schedule" element={<RequireAuth><SchedulePage /></RequireAuth>} />
          <Route path="/quotes" element={<RequireAuth><QuotesPage /></RequireAuth>} />
          <Route path="/assets" element={<RequireAuth><AssetsPage /></RequireAuth>} />
          <Route path="/forms" element={<RequireAuth><FormsPage /></RequireAuth>} />
          <Route path="/purchase-orders" element={<RequireAuth><PurchaseOrdersPage /></RequireAuth>} />
          <Route path="/suppliers" element={<RequireAuth><SuppliersPage /></RequireAuth>} />
          <Route path="/stock" element={<RequireAuth><StockPage /></RequireAuth>} />
          <Route path="/invoices" element={<RequireAuth><InvoicesPage /></RequireAuth>} />
          <Route path="/reports" element={<RequireAuth><ReportsPage /></RequireAuth>} />
          <Route path="/tracker" element={<RequireAuth><TrackerPage /></RequireAuth>} />
          <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </WorkspaceProvider>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
