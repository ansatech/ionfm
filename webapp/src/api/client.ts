// Clear any legacy localStorage keys from earlier builds
try {
  localStorage.removeItem('ionfm_token');
  localStorage.removeItem('ionfm_user');
} catch {
  // ignore
}

let onUnauthorizedCb: (() => void) | null = null;
export function onUnauthorized(cb: () => void): void {
  onUnauthorizedCb = cb;
}

/** Unwraps either `{ items: T[] }` or `T[]` responses uniformly. */
export function unwrapItems<T = any>(
  res: { items?: T[] } | T[] | null | undefined,
): T[] {
  if (Array.isArray(res)) return res;
  if (res && Array.isArray(res.items)) return res.items;
  return [];
}

export async function apiFetch<T = unknown>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (
    !headers.has('Content-Type') &&
    options.body &&
    typeof options.body === 'string'
  ) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`/api${path.startsWith('/') ? path : `/${path}`}`, {
    ...options,
    credentials: 'include',
    headers,
  });

  if (res.status === 401) {
    if (onUnauthorizedCb) onUnauthorizedCb();
    throw new Error('Session expired. Please sign in again.');
  }

  if (!res.ok) {
    let msg = `API error (${res.status})`;
    try {
      const errBody = (await res.json()) as { message?: string | string[] };
      if (Array.isArray(errBody.message)) msg = errBody.message.join(', ');
      else if (errBody.message) msg = errBody.message;
    } catch {
      // ignore non-JSON error bodies
    }
    throw new Error(msg);
  }

  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export function createListApi<T = any>(basePath: string) {
  return {
    list: () => apiFetch<{ items?: T[] } | T[]>(basePath),
  };
}

export * from './auth.api';
export * from './jobs.api';
export * from './purchasing.api';
export * from './records.api';
export {
  type AuthUser,
  type LoginResponse,
  type BackendBootstrapPayload,
} from '../types';
