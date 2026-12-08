import { createListApi } from './client';

export const purchaseOrdersApi = createListApi('/purchase-orders');
export const stockApi = createListApi('/stock');
export const suppliersApi = createListApi('/suppliers');
