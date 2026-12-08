import { fetchBootstrapData } from '../api/records.api';
import { mapBackendPayload } from './backendMapper';
import type { AuthUser } from '../types';

/** Dynamically loads the workspace engine chunk, binds the session, and hydrates from the IonFM API. */
export function startAndHydrateApp(
  user: AuthUser,
  onLogout: () => void,
): () => void {
  let cancelled = false;

  void (async () => {
    const engine = await import('../engine/workspaceEngine');
    if (cancelled) return;

    engine.initWorkspaceApp();
    engine.setBackendSession(user, onLogout);

    const payload = await fetchBootstrapData();
    if (cancelled) return;

    const mapped = mapBackendPayload(payload);
    engine.hydrateFromBackend(mapped);
  })();

  return () => {
    cancelled = true;
  };
}
