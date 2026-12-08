import type { AuthUser, BackendBootstrapPayload } from '../api/client';

export function initWorkspaceApp(): void;
export function setBackendSession(user: AuthUser | null, onLogout: () => void): void;
export function hydrateFromBackend(payload: BackendBootstrapPayload): void;
