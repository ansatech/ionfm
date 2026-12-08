import { apiFetch, createListApi } from './client';

export const jobsApi = {
  list: (limit = 200) =>
    apiFetch<{ items: any[]; total?: number }>(`/jobs?limit=${limit}`),
  get: (id: number) => apiFetch<any>(`/jobs/${id}`),
  create: (dto: Record<string, unknown>) =>
    apiFetch<any>('/jobs', { method: 'POST', body: JSON.stringify(dto) }),
  update: (id: number, dto: Record<string, unknown>) =>
    apiFetch<any>(`/jobs/${id}`, { method: 'PATCH', body: JSON.stringify(dto) }),
  remove: (id: number) => apiFetch<any>(`/jobs/${id}`, { method: 'DELETE' }),
};

export const quotesApi = createListApi('/quotes');
export const invoicesApi = createListApi('/invoices');
