import { Platform } from 'react-native';

const API_BASE =
  Platform.OS === 'web' ? '/api' : 'https://ionfm-mobile.ansatech.uk/api';

let authToken: string | null = null;

try {
  if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
    authToken = localStorage.getItem('ionfm_mobile_token');
  }
} catch {
  // ignore
}

export function setAuthToken(token: string | null) {
  authToken = token;
  try {
    if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
      if (token) localStorage.setItem('ionfm_mobile_token', token);
      else localStorage.removeItem('ionfm_mobile_token');
    }
  } catch {
    // ignore
  }
}

export function getAuthToken(): string | null {
  return authToken;
}

async function apiFetch<T = any>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  };
  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    credentials: 'include',
    headers,
  });

  if (!res.ok) {
    let msg = `API error (${res.status})`;
    try {
      const data = await res.json();
      if (Array.isArray(data.message)) msg = data.message.join(', ');
      else if (data.message) msg = data.message;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }

  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const mobileApi = {
  async login(email: string, password: string) {
    const data = await apiFetch<{
      access_token: string;
      user: { id: number; email: string; name: string; role: string };
    }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setAuthToken(data.access_token);
    return data;
  },

  async me() {
    return apiFetch<{ id: number; email: string; name: string; role: string }>(
      '/auth/me',
    );
  },

  async logout() {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } finally {
      setAuthToken(null);
    }
  },

  clockOn: () => apiFetch('/clock/on', { method: 'POST' }),
  clockOff: () => apiFetch('/clock/off', { method: 'POST' }),

  getSchedule: (date: string, engineerId?: number) =>
    apiFetch(
      `/mobile/schedule?date=${encodeURIComponent(date)}${
        engineerId ? `&engineerId=${engineerId}` : ''
      }`,
    ),

  listEngineers: () => apiFetch<any[]>('/mobile/engineers'),

  startTravel: (visitId: number) =>
    apiFetch(`/mobile/visits/${visitId}/travel`, { method: 'POST' }),

  arriveOnSite: (visitId: number) =>
    apiFetch(`/mobile/visits/${visitId}/arrive`, { method: 'POST' }),

  completeVisit: (
    visitId: number,
    body: {
      outcome: string;
      workCarriedOut: string;
      officeOnlyNote?: string;
      partsNeeded?: string;
      customerName?: string;
      customerSigUrl?: string;
      engineerSigUrl?: string;
    },
  ) =>
    apiFetch(`/mobile/visits/${visitId}/complete`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  reopenVisit: (visitId: number) =>
    apiFetch(`/mobile/visits/${visitId}/reopen`, { method: 'POST' }),

  saveAssetForm: (
    jobId: number,
    assetId: number,
    body: {
      answers: (string | null)[];
      condition: string;
      remedialNotes?: string;
    },
  ) =>
    apiFetch(`/mobile/jobs/${jobId}/assets/${assetId}/form`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  addMaterials: (
    jobId: number,
    body: {
      engineerId?: number;
      items: {
        kind: 'van' | 'app';
        description: string;
        qty: number;
        unitCost: number;
        stockItemId?: number;
      }[];
    },
  ) =>
    apiFetch(`/mobile/jobs/${jobId}/materials`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  raisePo: (
    jobId: number,
    body: {
      supplier: string;
      deliveryType: 'Collection' | 'Delivery';
      notes?: string;
      items: { description: string; qty: number; unitCost: number }[];
    },
  ) =>
    apiFetch(`/mobile/jobs/${jobId}/po`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  getClients: () => apiFetch<any[]>('/mobile/clients'),
  getMe: (engineerId?: number) =>
    apiFetch(`/mobile/me${engineerId ? `?engineerId=${engineerId}` : ''}`),
};
