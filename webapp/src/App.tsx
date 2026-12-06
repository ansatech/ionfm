import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ClientsPage } from './pages/ClientsPage';
import { DashboardPage } from './pages/DashboardPage';
import { EngineersPage } from './pages/EngineersPage';
import { InboxPage } from './pages/InboxPage';
import { JobDetailPage } from './pages/JobDetailPage';
import { JobsPage } from './pages/JobsPage';
import { LoginPage } from './pages/LoginPage';
import { ModulePlaceholderPage } from './pages/ModulePlaceholderPage';
import { NewJobPage } from './pages/NewJobPage';
import { RegisterPage } from './pages/RegisterPage';
import { SiteDetailPage } from './pages/SiteDetailPage';
import { SitesPage } from './pages/SitesPage';
import { SubcontractorsPage } from './pages/SubcontractorsPage';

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

          <Route
            path="/inbox"
            element={
              <RequireAuth>
                <InboxPage />
              </RequireAuth>
            }
          />
          <Route
            path="/job-reports"
            element={
              <RequireAuth>
                <ModulePlaceholderPage
                  title="Job Reports"
                  description="Engineer completion reports, photos, and PDF sign-off queue."
                />
              </RequireAuth>
            }
          />
          <Route
            path="/schedule"
            element={
              <RequireAuth>
                <ModulePlaceholderPage
                  title="Schedule"
                  description="Engineer day & week diary view with drag-and-drop job allocation and RAMS checks."
                />
              </RequireAuth>
            }
          />
          <Route
            path="/quotes"
            element={
              <RequireAuth>
                <ModulePlaceholderPage
                  title="Quotes"
                  description="QU-### quote builder, client approval tracking, and one-click conversion to jobs."
                />
              </RequireAuth>
            }
          />
          <Route
            path="/assets"
            element={
              <RequireAuth>
                <ModulePlaceholderPage
                  title="Assets & PPM"
                  description="Site asset register, compliance due dates, and 14-day auto-logged PPM jobs."
                />
              </RequireAuth>
            }
          />
          <Route
            path="/forms"
            element={
              <RequireAuth>
                <ModulePlaceholderPage
                  title="Forms"
                  description="Digital compliance certificate templates (Fire Alarm, Emergency Lighting, Extinguishers, PAT)."
                />
              </RequireAuth>
            }
          />
          <Route
            path="/purchase-orders"
            element={
              <RequireAuth>
                <ModulePlaceholderPage
                  title="Purchase Orders"
                  description="PO-### purchasing workflow, approvals, and job cost allocation."
                />
              </RequireAuth>
            }
          />
          <Route
            path="/suppliers"
            element={
              <RequireAuth>
                <ModulePlaceholderPage
                  title="Suppliers"
                  description="Supplier directory (CEF, Screwfix, Fortus) and parts catalogues."
                />
              </RequireAuth>
            }
          />
          <Route
            path="/stock"
            element={
              <RequireAuth>
                <ModulePlaceholderPage
                  title="Van Stock"
                  description="Van & warehouse inventory tracking with low-stock alerts."
                />
              </RequireAuth>
            }
          />
          <Route
            path="/invoices"
            element={
              <RequireAuth>
                <ModulePlaceholderPage
                  title="Invoices"
                  description="Raise ION#### invoices from completed jobs and sync with QuickBooks Online."
                />
              </RequireAuth>
            }
          />
          <Route
            path="/reports"
            element={
              <RequireAuth>
                <ModulePlaceholderPage
                  title="Reports"
                  description="SLA performance, job P&L margins, and PPM compliance analytics."
                />
              </RequireAuth>
            }
          />
          <Route
            path="/tracker"
            element={
              <RequireAuth>
                <ModulePlaceholderPage
                  title="Tracker"
                  description="Van GPS route replay, site arrival/departure timestamps, and labour reconciliation."
                />
              </RequireAuth>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
