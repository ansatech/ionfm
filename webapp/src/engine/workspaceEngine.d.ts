import type { AuthUser } from '../types';
import type { MappedHydrationData } from '../services/backendMapper';

export function initWorkspaceApp(): void;
export function setBackendSession(user: AuthUser, onLogout: () => void): void;
export function hydrateFromBackend(mapped: MappedHydrationData): void;
