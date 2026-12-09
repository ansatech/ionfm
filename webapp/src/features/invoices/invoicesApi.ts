import { useQuery } from '@tanstack/react-query';
import { api } from '../../api/client';
import { useMockInvoices } from '../../mock/invoiceMock';
import type { Invoice } from '../jobs/job/invoice/invoiceApi';
import { jobKeys } from '../jobs/jobsApi';

/** An invoice on the list: a draft's lines and totals are worked out from the job's costs. */
export type InvoiceRow = Invoice & {
  notes: string | null;
  client: { id: number; name: string; paymentTermsDays: number | null; invoiceEmail: string | null };
  job: {
    id: number;
    jobNumber: number;
    name: string;
    orderRef: string | null;
    subStatus: string | null;
    site: { id: number; name: string; address: string | null; postcode: string | null };
  } | null;
};

/** Under jobKeys.all, so invoice changes made from a job refresh the list too. */
export const invoiceKeys = { list: [...jobKeys.all, 'invoices'] as const };

/**
 * The invoices, from the in-browser mock for now (src/mock/invoiceMock.ts). "Jobs to invoice"
 * still comes from the API.
 */
export function useInvoices() {
  const items = useMockInvoices();
  const summary = useQuery({
    queryKey: invoiceKeys.list,
    queryFn: ({ signal }) => api.get<{ summary: { jobsToInvoice: number } }>('/invoices', undefined, signal),
  });
  return {
    isPending: false,
    isError: false as const,
    error: null as Error | null,
    data: { items, summary: { totalCount: items.length, jobsToInvoice: summary.data?.summary.jobsToInvoice ?? 0 } },
  };
}
