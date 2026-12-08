import { fetchBootstrapData, type AuthUser } from '../api/client';
import {
  hydrateFromBackend,
  initWorkspaceApp,
  setBackendSession,
} from '../engine/workspaceEngine';

/** Initializes the UI engine, binds the session, and hydrates from the IonFM API. */
export function startAndHydrateApp(
  user: AuthUser,
  onLogout: () => void,
): () => void {
  let cancelled = false;
  initWorkspaceApp();
  setBackendSession(user, onLogout);

  fetchBootstrapData().then((payload) => {
    if (!cancelled) {
      hydrateFromBackend(payload);
    }
  });

  return () => {
    cancelled = true;
  };
}
