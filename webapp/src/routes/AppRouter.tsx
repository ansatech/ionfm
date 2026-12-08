import { useEffect } from 'react';
import { AppShell } from '../components/layout/AppShell';
import { startAndHydrateApp } from '../services/backendHydrator';
import type { AuthUser } from '../types';

interface AppRouterProps {
  user: AuthUser;
  onLogout: () => void;
}

/** Coordinates the authenticated workspace shell, URL slug routing, and backend hydration. */
export function AppRouter({ user, onLogout }: AppRouterProps) {
  useEffect(() => {
    return startAndHydrateApp(user, onLogout);
  }, [user, onLogout]);

  return <AppShell />;
}
