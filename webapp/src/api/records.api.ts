import { apiFetch, createListApi, unwrapItems } from './client';
import { jobsApi, quotesApi, invoicesApi } from './jobs.api';
import { purchaseOrdersApi, stockApi, suppliersApi } from './purchasing.api';
import type { BackendBootstrapPayload } from '../types';

export const clientsApi = createListApi('/clients');
export const sitesApi = createListApi('/sites');
export const engineersApi = createListApi('/engineers');
export const assetsApi = createListApi('/assets');
export const visitsApi = {
  list: () => apiFetch<any[]>('/jobs/visits/list'),
};
export const formsApi = createListApi('/forms');
export const trackerApi = {
  pings: () => apiFetch<any[]>('/tracker/pings'),
};
export const inboxApi = {
  messages: () => apiFetch<any[]>('/gmail/messages'),
};

export async function fetchBootstrapData(): Promise<BackendBootstrapPayload> {
  const [
    clients,
    sites,
    engineers,
    assets,
    jobsRes,
    visits,
    quotes,
    invoicesRes,
    poRes,
    stockRes,
    suppliers,
    forms,
    pings,
    inbox,
  ] = await Promise.all([
    clientsApi.list().catch(() => []),
    sitesApi.list().catch(() => []),
    engineersApi.list().catch(() => []),
    assetsApi.list().catch(() => []),
    jobsApi.list(200).catch(() => ({ items: [] })),
    visitsApi.list().catch(() => []),
    quotesApi.list().catch(() => []),
    invoicesApi.list().catch(() => ({ items: [] })),
    purchaseOrdersApi.list().catch(() => ({ items: [] })),
    stockApi.list().catch(() => ({ items: [] })),
    suppliersApi.list().catch(() => []),
    formsApi.list().catch(() => []),
    trackerApi.pings().catch(() => []),
    inboxApi.messages().catch(() => []),
  ]);

  return {
    clients: unwrapItems(clients),
    sites: unwrapItems(sites),
    engineers: unwrapItems(engineers),
    assets: unwrapItems(assets),
    jobs: unwrapItems(jobsRes),
    visits: unwrapItems<any>(visits),
    quotes: unwrapItems<any>(quotes),
    invoices: unwrapItems<any>(invoicesRes),
    purchaseOrders: unwrapItems<any>(poRes),
    stock: unwrapItems<any>(stockRes),
    suppliers: unwrapItems<any>(suppliers),
    forms: unwrapItems<any>(forms),
    pings: unwrapItems<any>(pings),
    inbox: unwrapItems<any>(inbox),
  };
}
