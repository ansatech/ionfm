import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useUrlSlug } from '../hooks/useUrlSlug';
import { VALID_ROUTE_SLUGS, type RouteSlug } from '../routes/routes';
import {
  navigateLegacyEngine,
  refreshHydration,
  startAndHydrateApp,
} from '../services/backendHydrator';
import type { MappedHydrationData } from '../services/backendMapper';
import type { AuthUser, BackendBootstrapPayload } from '../types';
import { WorkspaceContext, type WorkspaceState } from './workspaceStore';

interface WorkspaceProviderProps {
  user: AuthUser;
  onLogout: () => void;
  reactOwnedRoutes?: readonly RouteSlug[];
  children: ReactNode;
}

const EMPTY_ROUTES: readonly RouteSlug[] = [];

/** Provides centralized workspace data, URL slug routing, and backend hydration to React components. */
export function WorkspaceProvider({
  user,
  onLogout,
  reactOwnedRoutes = EMPTY_ROUTES,
  children,
}: WorkspaceProviderProps) {
  const { slug: activeRoute, navigate: navigateUrl, syncSlug } = useUrlSlug();
  const [rawPayload, setRawPayload] = useState<BackendBootstrapPayload | null>(null);
  const [data, setData] = useState<MappedHydrationData | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [hasLegacySubView, setHasLegacySubView] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return startAndHydrateApp(user, onLogout, {
      reactOwnedRoutes,
      onEngineRouteChange: (slug, subView) => {
        setHasLegacySubView(subView);
        if (VALID_ROUTE_SLUGS.has(slug)) {
          syncSlug(slug as RouteSlug);
        }
      },
      onHydrated: (payload, mapped) => {
        setRawPayload(payload);
        setData(mapped);
        setError(null);
      },
      onError: (err) => {
        setError(err instanceof Error ? err.message : 'Failed to hydrate workspace data');
      },
    });
  }, [user, onLogout, reactOwnedRoutes, syncSlug]);

  const navigate = useCallback(
    (nextSlug: RouteSlug) => {
      setHasLegacySubView(false);
      navigateUrl(nextSlug);
      navigateLegacyEngine(nextSlug);
    },
    [navigateUrl],
  );

  const refresh = useCallback(async () => {
    setIsRefreshing(true);
    setError(null);
    try {
      const { payload, mapped } = await refreshHydration();
      setRawPayload(payload);
      setData(mapped);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to refresh workspace data');
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  const loading = isRefreshing || (data === null && error === null);

  const value = useMemo<WorkspaceState>(
    () => ({
      user,
      rawPayload,
      data,
      loading,
      error,
      activeRoute,
      hasLegacySubView,
      navigate,
      refresh,
      onLogout,
    }),
    [
      user,
      rawPayload,
      data,
      loading,
      error,
      activeRoute,
      hasLegacySubView,
      navigate,
      refresh,
      onLogout,
    ],
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}
