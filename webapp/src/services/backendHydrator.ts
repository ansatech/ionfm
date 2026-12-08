import { fetchBootstrapData, type AuthUser } from '../api/client';
import {
  hydrateFromBackend,
  initPrototypeApp,
  setBackendSession,
} from '../prototype/engine';

/** Initializes the UI engine, binds the session, and hydrates from the IonFM API. */
export function startAndHydrateApp(
  user: AuthUser,
  onLogout: () => void,
): () => void {
  let cancelled = false;
  initPrototypeApp();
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
