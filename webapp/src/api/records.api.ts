import { createListApi, unwrapItems } from './client';
import { jobsApi, quotesApi, invoicesApi } from './jobs.api';
import { purchaseOrdersApi, stockApi, suppliersApi } from './purchasing.api';
import type { BackendBootstrapPayload } from '../types';

export const clientsApi = createListApi('/clients');
export const sitesApi = createListApi('/sites');
export const engineersApi = createListApi('/engineers');
export const assetsApi = createListApi('/assets');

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
