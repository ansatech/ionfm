import type { AuthUser } from '../types';
import type { MappedHydrationData } from '../services/backendMapper';

export function initWorkspaceApp(): void;
export function setBackendSession(user: AuthUser, onLogout: () => void): void;
export function hydrateFromBackend(mapped: MappedHydrationData): void;
export function navigateWorkspace(slug: string): void;
export function setReactBridge(
  ownedRoutes: readonly string[],
  onRouteSync: (slug: string, hasLegacySubView: boolean) => void,
): void;
export function openLegacyRecord(type: 'client' | 'site' | 'sup' | 'sub' | 'eng', id: string): void;
export function openLegacyNewRecord(
  type: 'client' | 'site' | 'sup' | 'sub' | 'eng',
  forClient?: string,
): void;
export function openLegacyJob(jobNo: number): void;
export function openLegacyNewJob(): void;
export function openLegacyNewQuote(): void;
export function openLegacyAsset(assetId: string): void;
export function openLegacyPo(poNo: string): void;
