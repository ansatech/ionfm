import { fetchBootstrapData } from '../api/records.api';
import { mapBackendPayload, type MappedHydrationData } from './backendMapper';
import type { AuthUser, BackendBootstrapPayload } from '../types';

export type LegacyDirectoryType = 'client' | 'site' | 'sup' | 'sub' | 'eng';

export interface HydrationCallbacks {
  reactOwnedRoutes?: readonly string[];
  onEngineRouteChange?: (slug: string, hasLegacySubView: boolean) => void;
  onHydrated?: (payload: BackendBootstrapPayload, mapped: MappedHydrationData) => void;
  onError?: (err: unknown) => void;
}

/** Fetches bootstrap data, normalizes it, and pushes it into the workspace engine. */
export async function refreshHydration(): Promise<{
  payload: BackendBootstrapPayload;
  mapped: MappedHydrationData;
}> {
  const [engine, payload] = await Promise.all([
    import('../engine/workspaceEngine'),
    fetchBootstrapData(),
  ]);
  const mapped = mapBackendPayload(payload);
  engine.hydrateFromBackend(mapped);
  return { payload, mapped };
}

/** Navigates the legacy workspace engine to the requested route slug if loaded. */
export function navigateLegacyEngine(slug: string): void {
  void import('../engine/workspaceEngine').then((engine) => {
    engine.navigateWorkspace(slug);
  });
}

/** Opens a legacy detail record view (client, site, supplier, subcontractor, engineer) inside #main. */
export function openLegacyRecord(type: LegacyDirectoryType, id: string): void {
  void import('../engine/workspaceEngine').then((engine) => {
    engine.openLegacyRecord(type, id);
  });
}

/** Opens the legacy "Add new record" modal inside the engine. */
export function openLegacyNewRecord(type: LegacyDirectoryType, forClient?: string): void {
  void import('../engine/workspaceEngine').then((engine) => {
    engine.openLegacyNewRecord(type, forClient);
  });
}

/** Opens a legacy job or quote detail tab inside the workspace engine. */
export function openLegacyJob(jobNo: number): void {
  void import('../engine/workspaceEngine').then((engine) => {
    engine.openLegacyJob(jobNo);
  });
}

/** Opens the legacy new job creation workflow. */
export function openLegacyNewJob(): void {
  void import('../engine/workspaceEngine').then((engine) => {
    engine.openLegacyNewJob();
  });
}

/** Opens the legacy new quote creation workflow. */
export function openLegacyNewQuote(): void {
  void import('../engine/workspaceEngine').then((engine) => {
    engine.openLegacyNewQuote();
  });
}

/** Opens a legacy asset detail page inside the workspace engine. */
export function openLegacyAsset(assetId: string): void {
  void import('../engine/workspaceEngine').then((engine) => {
    engine.openLegacyAsset(assetId);
  });
}

/** Opens a legacy purchase order detail view inside the workspace engine. */
export function openLegacyPo(poNo: string): void {
  void import('../engine/workspaceEngine').then((engine) => {
    engine.openLegacyPo(poNo);
  });
}

/** Dynamically loads the workspace engine chunk, binds the session, and hydrates from the IonFM API. */
export function startAndHydrateApp(
  user: AuthUser,
  onLogout: () => void,
  callbacks?: HydrationCallbacks,
): () => void {
  let cancelled = false;

  void (async () => {
    try {
      const engine = await import('../engine/workspaceEngine');
      if (cancelled) return;

      engine.initWorkspaceApp();
      engine.setBackendSession(user, onLogout);
      if (callbacks?.reactOwnedRoutes && callbacks?.onEngineRouteChange) {
        engine.setReactBridge(callbacks.reactOwnedRoutes, callbacks.onEngineRouteChange);
      }

      const payload = await fetchBootstrapData();
      if (cancelled) return;

      const mapped = mapBackendPayload(payload);
      engine.hydrateFromBackend(mapped);
      callbacks?.onHydrated?.(payload, mapped);
    } catch (err) {
      if (!cancelled) callbacks?.onError?.(err);
    }
  })();

  return () => {
    cancelled = true;
  };
}
