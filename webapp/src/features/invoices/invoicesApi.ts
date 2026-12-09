import { useQuery } from '@tanstack/react-query';
import { api } from '../../api/client';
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

/** Every invoice (GET /api/invoices); a draft's lines and totals follow the job's costs until it is sent. */
export function useInvoices() {
  return useQuery({
    queryKey: invoiceKeys.list,
    queryFn: ({ signal }) =>
      api.get<{ items: InvoiceRow[]; summary: { totalCount: number; jobsToInvoice: number } }>('/invoices', undefined, signal),
  });
}
