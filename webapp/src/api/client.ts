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

export const authApi = {
  async login(email: string, password: string): Promise<LoginResponse> {
    return apiFetch<LoginResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },
  async me(): Promise<AuthUser> {
    return apiFetch<AuthUser>('/auth/me');
  },
  async sessions(): Promise<any[]> {
    return apiFetch<any[]>('/auth/sessions');
  },
  async logout(): Promise<void> {
    await apiFetch('/auth/logout', { method: 'POST' });
  },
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

export const clientsApi = {
  list: () => apiFetch<any[]>('/clients'),
};

export const sitesApi = {
  list: () => apiFetch<any[]>('/sites'),
};

export const engineersApi = {
  list: () => apiFetch<any[]>('/engineers'),
};

export const assetsApi = {
  list: () => apiFetch<any[]>('/assets'),
};

export const quotesApi = {
  list: () => apiFetch<any[]>('/quotes'),
};

export const invoicesApi = {
  list: () => apiFetch<{ items: any[] } | any[]>('/invoices'),
};

export const purchaseOrdersApi = {
  list: () => apiFetch<{ items: any[] } | any[]>('/purchase-orders'),
};

export const stockApi = {
  list: () => apiFetch<{ items: any[] } | any[]>('/stock'),
};

export const suppliersApi = {
  list: () => apiFetch<any[]>('/suppliers'),
};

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

export async function fetchBootstrapData(): Promise<BackendBootstrapPayload> {
  const [clients, sites, engineers, assets, jobsRes, quotes, invoicesRes, poRes, stockRes, suppliers] =
    await Promise.all([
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
    clients: Array.isArray(clients) ? clients : [],
    sites: Array.isArray(sites) ? sites : [],
    engineers: Array.isArray(engineers) ? engineers : [],
    assets: Array.isArray(assets) ? assets : [],
    jobs: Array.isArray(jobsRes?.items) ? jobsRes.items : Array.isArray(jobsRes) ? jobsRes : [],
    quotes: Array.isArray(quotes) ? quotes : [],
    invoices: Array.isArray((invoicesRes as any)?.items)
      ? (invoicesRes as any).items
      : Array.isArray(invoicesRes)
        ? invoicesRes
        : [],
    purchaseOrders: Array.isArray((poRes as any)?.items)
      ? (poRes as any).items
      : Array.isArray(poRes)
        ? poRes
        : [],
    stock: Array.isArray((stockRes as any)?.items)
      ? (stockRes as any).items
      : Array.isArray(stockRes)
        ? stockRes
        : [],
    suppliers: Array.isArray(suppliers) ? suppliers : [],
  };
}
