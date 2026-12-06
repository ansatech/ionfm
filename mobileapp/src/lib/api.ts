import { Platform } from 'react-native';

const TOKEN_KEY = 'ionfm_mobile_token';
let memoryToken: string | null = null;

const API_BASE =
  Platform.OS === 'web' ? '/api' : 'https://ionfm-mobile.ansatech.uk/api';

export function getToken(): string | null {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage.getItem(TOKEN_KEY);
  }
  return memoryToken;
}

export function setToken(token: string | null) {
  memoryToken = token;
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
    if (token) window.localStorage.setItem(TOKEN_KEY, token);
    else window.localStorage.removeItem(TOKEN_KEY);
  }
}

export interface AuthUser {
  id: number;
  email: string;
  name: string;
  role: string;
  initials: string;
  avatarColor: string;
  engineerId?: number | null;
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    if (res.status === 401 && path !== '/auth/login') {
      setToken(null);
    }
    throw new Error(body.message || `Request failed (${res.status})`);
  }

  const text = await res.text();
  return (text ? JSON.parse(text) : null) as T;
}
