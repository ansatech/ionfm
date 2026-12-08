export interface AuthUser {
  id: number;
  email: string;
  name: string;
  role: string;
  initials: string;
  avatarColor?: string;
  engineerId?: number | null;
}

export interface LoginResponse {
  access_token: string;
  sessionId: string;
  user: AuthUser;
}

export interface BackendBootstrapPayload {
  clients: any[];
  sites: any[];
  engineers: any[];
  assets: any[];
  jobs: any[];
  quotes: any[];
  invoices: any[];
  purchaseOrders: any[];
  stock: any[];
  suppliers: any[];
}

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
export function unwrapItems<T = any>(res: { items?: T[] } | T[] | null | undefined): T[] {
  if (Array.isArray(res)) return res;
  if (res && Array.isArray(res.items)) return res.items;
  return [];
}

export async function apiFetch<T = unknown>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body && typeof options.body === 'string') {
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

function createListApi<T = any>(basePath: string) {
  return {
    list: () => apiFetch<{ items?: T[] } | T[]>(basePath),
  };
}

export const authApi = {
  login: (email: string, password: string) =>
    apiFetch<LoginResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  me: () => apiFetch<AuthUser>('/auth/me'),
  sessions: () => apiFetch<any[]>('/auth/sessions'),
  logout: () => apiFetch<void>('/auth/logout', { method: 'POST' }),
};

export const healthApi = {
  check: () => apiFetch<{ status: string; db: string; timestamp: string }>('/health'),
};

export const jobsApi = {
  list: (limit = 200) => apiFetch<{ items: any[]; total?: number }>(`/jobs?limit=${limit}`),
  get: (id: number) => apiFetch<any>(`/jobs/${id}`),
  create: (dto: Record<string, unknown>) =>
    apiFetch<any>('/jobs', { method: 'POST', body: JSON.stringify(dto) }),
  update: (id: number, dto: Record<string, unknown>) =>
    apiFetch<any>(`/jobs/${id}`, { method: 'PATCH', body: JSON.stringify(dto) }),
  remove: (id: number) => apiFetch<any>(`/jobs/${id}`, { method: 'DELETE' }),
};

export const clientsApi = createListApi('/clients');
export const sitesApi = createListApi('/sites');
export const engineersApi = createListApi('/engineers');
export const assetsApi = createListApi('/assets');
export const quotesApi = createListApi('/quotes');
export const invoicesApi = createListApi('/invoices');
export const purchaseOrdersApi = createListApi('/purchase-orders');
export const stockApi = createListApi('/stock');
export const suppliersApi = createListApi('/suppliers');

export async function fetchBootstrapData(): Promise<BackendBootstrapPayload> {
  const [
    clients,
    sites,
    engineers,
    assets,
    jobsRes,
    quotes,
    invoicesRes,
    poRes,
    stockRes,
    suppliers,
  ] = await Promise.all([
    clientsApi.list().catch(() => []),
    sitesApi.list().catch(() => []),
    engineersApi.list().catch(() => []),
    assetsApi.list().catch(() => []),
    jobsApi.list(200).catch(() => ({ items: [] })),
    quotesApi.list().catch(() => []),
    invoicesApi.list().catch(() => ({ items: [] })),
    purchaseOrdersApi.list().catch(() => ({ items: [] })),
    stockApi.list().catch(() => ({ items: [] })),
    suppliersApi.list().catch(() => []),
  ]);

  return {
    clients: unwrapItems(clients),
    sites: unwrapItems(sites),
    engineers: unwrapItems(engineers),
    assets: unwrapItems(assets),
    jobs: unwrapItems(jobsRes),
    quotes: unwrapItems(quotes),
    invoices: unwrapItems(invoicesRes),
    purchaseOrders: unwrapItems(poRes),
    stock: unwrapItems(stockRes),
    suppliers: unwrapItems(suppliers),
  };
}
