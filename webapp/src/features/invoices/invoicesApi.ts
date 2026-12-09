import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';
import type { Invoice } from '../jobs/job/invoice/invoiceApi';
import { jobKeys } from '../jobs/jobsApi';

export type CreditNote = { id: number; creditNumber: string; amount: number; reason: string | null; createdAt: string };

/** GET /api/invoices item. */
export type InvoiceRow = Invoice & {
  chasedAt: string | null;
  notes: string | null;
  client: { id: number; name: string; paymentTermsDays: number | null; invoiceEmail: string | null };
  job: {
    id: number;
    jobNumber: number;
    name: string;
    orderRef: string | null;
    site: { id: number; name: string; postcode: string | null };
  } | null;
  creditNotes: CreditNote[];
};

export type InvoiceList = {
  items: InvoiceRow[];
  summary: { totalCount: number; totalOutstanding: number; jobsToInvoice: number };
};

/** Under jobKeys.all, so invoice changes made from a job refresh the list too. */
export const invoiceKeys = { list: [...jobKeys.all, 'invoices'] as const };

export function useInvoices() {
  return useQuery({
    queryKey: invoiceKeys.list,
    queryFn: ({ signal }) => api.get<InvoiceList>('/invoices', undefined, signal),
  });
}

/** A payment reminder was emailed (POST /invoices/:id/chase). */
export function useInvoiceChase() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, to }: { id: number; to: string }) => api.post(`/invoices/${id}/chase`, { to }),
    onSettled: () => qc.invalidateQueries({ queryKey: jobKeys.all }),
  });
}
