import { createContext, useContext } from 'react';
import type { RouteSlug } from '../routes/routes';
import type { MappedHydrationData } from '../services/backendMapper';
import type { AuthUser, BackendBootstrapPayload } from '../types';

export interface WorkspaceState {
  user: AuthUser;
  rawPayload: BackendBootstrapPayload | null;
  data: MappedHydrationData | null;
  loading: boolean;
  error: string | null;
  activeRoute: RouteSlug;
  hasLegacySubView: boolean;
  navigate: (slug: RouteSlug) => void;
  refresh: () => Promise<void>;
  onLogout: () => void;
}

export const WorkspaceContext = createContext<WorkspaceState | null>(null);

/** Reads the active IonFM workspace state and navigation/hydration controls. */
export function useWorkspace(): WorkspaceState {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspace must be used within a WorkspaceProvider');
  }
  return ctx;
}
