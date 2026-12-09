import { Platform } from 'react-native';

import { getItem, setItem } from './storage';
import type {
  ClientDocs,
  ClockEntry,
  Engineer,
  JobAsset,
  JobListItem,
  MeInfo,
  PurchaseOrder,
  RecordDocument,
  Schedule,
  User,
  Visit,
  Attachment,
  Job,
} from './types';

// The web build is served from ionfm-mobile.ansatech.uk, which proxies /api to the backend.
// Phone builds call the same proxy by its full address.
export const API_BASE = Platform.OS === 'web' ? '/api' : 'https://ionfm-mobile.ansatech.uk/api';

const TOKEN_KEY = 'ionfm_mobile_token';
let token: string | null = null;
let onUnauthorized: (() => void) | null = null;

export async function loadToken() {
  token = await getItem(TOKEN_KEY);
  return token;
}
export async function saveToken(t: string | null) {
  token = t;
  await setItem(TOKEN_KEY, t);
}
export function setUnauthorizedHandler(fn: (() => void) | null) {
  onUnauthorized = fn;
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (init.body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method: init.method || 'GET',
      headers,
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      credentials: 'include',
    });
  } catch {
    throw new ApiError(0, 'No connection. Check your signal and try again.');
  }
  if (!res.ok) {
    let msg = `Something went wrong (${res.status})`;
    try {
      const data = await res.json();
      if (Array.isArray(data?.message)) msg = data.message.join(', ');
      else if (typeof data?.message === 'string') msg = data.message;
    } catch {
      // not JSON
    }
    if (res.status === 401 && !path.startsWith('/auth/login')) onUnauthorized?.();
    throw new ApiError(res.status, msg);
  }
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

const post = <T>(path: string, body?: unknown) => request<T>(path, { method: 'POST', body: body ?? {} });

export interface CompleteBody {
  outcome: string;
  workCarriedOut: string;
  officeOnlyNote?: string;
  partsNeeded?: string;
  customerName?: string;
  customerSigUrl?: string;
  engineerSigUrl?: string;
}

export interface MaterialItem {
  kind: 'van' | 'app';
  description: string;
  qty: number;
  unitCost: number;
  stockItemId?: number;
}

export interface PoBody {
  supplier: string;
  deliveryType: 'Collection' | 'Delivery';
  notes?: string;
  items: { description: string; qty: number; unitCost: number }[];
}

export const api = {
  login: (email: string, password: string) =>
    post<{ access_token: string; sessionId: string; user: User }>('/auth/login', { email, password }),
  me: () => request<User>('/auth/me'),
  logout: () => post<{ ok: boolean }>('/auth/logout'),

  engineers: () => request<Engineer[]>('/mobile/engineers'),
  schedule: (date: string, engineerId?: number | null) =>
    request<Schedule>(`/mobile/schedule?date=${encodeURIComponent(date)}${engineerId ? `&engineerId=${engineerId}` : ''}`),
  mobileMe: (engineerId?: number | null) => request<MeInfo>(`/mobile/me${engineerId ? `?engineerId=${engineerId}` : ''}`),
  clients: () => request<ClientDocs[]>('/mobile/clients'),
  clientDocuments: (clientId: number) => request<RecordDocument[]>(`/records/client/${clientId}/documents`),

  travel: (visitId: number) => post<Visit>(`/mobile/visits/${visitId}/travel`),
  arrive: (visitId: number) => post<Visit>(`/mobile/visits/${visitId}/arrive`),
  complete: (visitId: number, body: CompleteBody) => post<Visit>(`/mobile/visits/${visitId}/complete`, body),
  reopen: (visitId: number) => post<Visit>(`/mobile/visits/${visitId}/reopen`),

  // The backend stores only { answers } today; res, data and cname are what the web app's certificates read.
  saveAssetForm: (
    jobId: number,
    assetId: number,
    body: {
      answers: (string | null)[];
      res?: (string | null)[];
      data?: { f: Record<string, string>; cmt: string; t: Record<string, unknown>; x: Record<string, string> };
      cname?: string;
      condition: string;
      remedialNotes?: string;
    },
  ) =>
    post<JobAsset>(`/mobile/jobs/${jobId}/assets/${assetId}/form`, body),
  addMaterials: (jobId: number, body: { engineerId?: number; items: MaterialItem[] }) =>
    post<unknown[]>(`/mobile/jobs/${jobId}/materials`, body),
  raisePo: (jobId: number, body: PoBody) => post<PurchaseOrder>(`/mobile/jobs/${jobId}/po`, body),
  addAttachment: (jobId: number, body: { kind?: string; filename: string; mimeType?: string; dataUrl: string }) =>
    post<Attachment>(`/jobs/${jobId}/attachments`, body),

  clockToday: () => request<ClockEntry | null>('/clock/today'),
  clockOn: () => post<ClockEntry>('/clock/on'),
  clockOff: () => post<ClockEntry | null>('/clock/off'),

  ping: (body: { lat: number; lng: number; accuracy?: number; event?: string; jobId?: number; engineerId?: number }) =>
    post<unknown>('/tracker/pings', body),

  dayVisits: (date: string) => request<Visit[]>(`/jobs/visits/list?date=${encodeURIComponent(date)}`),
  siteJobs: (q: string, clientId: number) =>
    request<{ items: JobListItem[] }>(`/jobs?q=${encodeURIComponent(q)}&clientId=${clientId}&status=ALL`),
  job: (jobNumber: number) => request<Job & { visits: (Omit<Visit, 'job'> & { engineer?: Engineer })[] }>(`/jobs/${jobNumber}`),
};
