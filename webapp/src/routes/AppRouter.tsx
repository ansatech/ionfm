import type { ComponentType } from 'react';
import { AppShell } from '../components/layout/AppShell';
import {
  ClientsPage,
  EngineersPage,
  MIGRATED_DIRECTORY_ROUTES,
  SitesPage,
  SubcontractorsPage,
  SuppliersPage,
} from '../features/directory';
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
};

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
      reactOwnedRoutes={MIGRATED_DIRECTORY_ROUTES}
    >
      <HybridWorkspaceShell />
    </WorkspaceProvider>
  );
}
