import { apiFetch } from './client';
import type { AuthUser, LoginResponse } from '../types';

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
  check: () =>
    apiFetch<{ status: string; db: string; timestamp: string }>('/health'),
};
