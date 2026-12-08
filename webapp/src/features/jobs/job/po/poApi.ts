import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../../../api/client';
import { jobKeys } from '../../jobsApi';

export type PoLine = {
  id: number;
  poId: number;
  description: string;
  code: string | null;
  qty: number;
  receivedQty: number;
  unitCost: number;
};

export type PoStatus =
  'RAISED' | 'APPROVED' | 'ORDERED' | 'PARTIAL' | 'RECEIVED' | 'IN_QUERY' | 'INVOICED' | 'CANCELLED';

/** A PurchaseOrder as included in GET /api/jobs/:id. */
export type PurchaseOrder = {
  id: number;
  poNumber: string;
  jobId: number;
  supplier: string;
  description: string;
  total: number;
  raisedBy: string;
  status: PoStatus;
  deliveryType: string;
  notes: string | null;
  fromApp: boolean;
  createdAt: string;
  lines: PoLine[];
};

export type Supplier = {
  id: number;
  name: string;
  accountCode: string | null;
  email: string | null;
  phone: string | null;
};

export type RaisePoBody = {
  supplier: string;
  deliveryType: string;
  notes?: string;
  lines: { description: string; code?: string; qty: number; unitCost: number; markupPct: number }[];
};

const suppliersKey = ['suppliers', 'list'] as const;

export function useSuppliers() {
  return useQuery({
    queryKey: suppliersKey,
    queryFn: ({ signal }) => api.get<Supplier[]>('/suppliers', undefined, signal),
    staleTime: 60_000,
  });
}

export function useCreateSupplier() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { name: string; accountCode?: string; email?: string; phone?: string }) =>
      api.post<Supplier>('/suppliers', body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['suppliers'] }),
  });
}

/** POs change the job's costs and value, so refresh the job and the list. */
function useRefresh() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: jobKeys.all });
}

export function useRaisePo(jobId: number) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (body: RaisePoBody) => api.post<PurchaseOrder>(`/jobs/${jobId}/purchase-orders`, body),
    onSettled: refresh,
  });
}

export function useCancelPo() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (id: number) => api.patch<PurchaseOrder>(`/purchase-orders/${id}`, { status: 'CANCELLED' }),
    onSettled: refresh,
  });
}

/** Marks every line of a PO as fully received. */
export function useReceivePo() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (po: PurchaseOrder) =>
      api.post<PurchaseOrder>(`/purchase-orders/${po.id}/receive`, {
        lines: po.lines.map((l) => ({ lineId: l.id, receivedQty: l.qty })),
      }),
    onSettled: refresh,
  });
}
