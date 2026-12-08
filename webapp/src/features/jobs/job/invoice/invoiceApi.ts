import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../../../api/client';
import { jobKeys } from '../../jobsApi';
import type { VatCode } from '../costs/costApi';

export type InvoiceStatus = 'DRAFT' | 'SENT' | 'PARTIAL' | 'PAID' | 'OVERDUE' | 'CREDITED' | 'VOID';

export type InvoiceLine = {
  id: number;
  description: string;
  qty: number;
  unitPrice: number;
  total: number;
  vatCode: VatCode;
};

/** An Invoice as included in GET /api/jobs/:id. */
export type Invoice = {
  id: number;
  invoiceNumber: string;
  status: InvoiceStatus;
  subtotal: number;
  vatAmount: number;
  total: number;
  paidAmount: number;
  dueDate: string | null;
  sentAt: string | null;
  paidAt: string | null;
  paymentTerms: string;
  createdBy: string;
  createdAt: string;
  lines: InvoiceLine[];
};

/** Invoices change the job (status, activity), so refresh the job and the list. */
function useRefresh() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: jobKeys.all });
}

export function useCreateInvoiceFromJob(jobId: number) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (body: { summarise: boolean; paymentTerms: string }) =>
      api.post<Invoice>(`/invoices/from-job/${jobId}`, body),
    onSettled: refresh,
  });
}

export function useUpdateInvoice() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, patch }: { id: number; patch: { status?: InvoiceStatus; paymentTerms?: string } }) =>
      api.patch<Invoice>(`/invoices/${id}`, patch),
    onSettled: refresh,
  });
}
