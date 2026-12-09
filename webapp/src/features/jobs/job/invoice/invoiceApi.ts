import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../../../api/client';
import type { EmailPayload } from '../../../mail/mailTypes';
import type { CreditLine } from '../../../invoices/invoiceDocs';
import { jobKeys } from '../../jobsApi';
import type { JobDetail } from '../jobApi';
import type { VatCode } from '../costs/costApi';

export type InvoiceStatus = 'DRAFT' | 'SENT' | 'PARTIAL' | 'PAID' | 'OVERDUE' | 'CREDITED' | 'VOID';

export type InvoiceLine = {
  id: number;
  description: string;
  qty: number;
  unitPrice: number;
  total: number;
  unit: string;
  vatCode: VatCode;
};

export type InvoicePayment = {
  id: number;
  amount: number;
  paidOn: string;
  method: string;
  reference: string | null;
  createdBy: string;
};

export type CreditNote = {
  id: number;
  creditNumber: string;
  amount: number;
  net: number | null;
  vat: number | null;
  reason: string | null;
  linesJson: CreditLine[] | null;
  createdBy: string;
  createdAt: string;
};

/** An invoice with its lines, payments and credit notes (INVOICE_PARTS). */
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
  chasedAt: string | null;
  paymentTerms: string;
  layout: 'item' | 'sum';
  lineOrder: string[] | null;
  sentTo: string[] | null;
  createdBy: string;
  createdAt: string;
  lines: InvoiceLine[];
  payments: InvoicePayment[];
  creditNotes: CreditNote[];
};

/**
 * An invoice action (POST /api/invoices/...). Every change is recorded on the job's activity by the
 * API, so the job and the Invoices list are refetched afterwards.
 */
function useInvoiceMutation<V, R = unknown>(fn: (v: V) => Promise<R>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSettled: () => qc.invalidateQueries({ queryKey: jobKeys.all }),
  });
}

/** Opening the Invoice tab: the draft, new or already started (POST /invoices/from-job/:jobId). */
export const useCreateInvoiceFromJob = () =>
  useInvoiceMutation((jobId: number) => api.post<Invoice>(`/invoices/from-job/${jobId}`));

export type DraftPatch = { layout?: 'item' | 'sum'; lineOrder?: string[]; paymentTerms?: string };
export const useUpdateDraft = () =>
  useInvoiceMutation(({ id, patch }: { id: number; patch: DraftPatch }) => api.patch<Invoice>(`/invoices/${id}`, patch));

/**
 * Emails the draft and marks it sent: the API fixes the lines from the job's costs, keeps the PDF
 * with the job's documents and moves the job to Invoiced.
 */
export const useSendInvoice = () =>
  useInvoiceMutation(({ id, paymentTerms, email }: { id: number; paymentTerms: string; email: EmailPayload }) =>
    api.post<Invoice>(`/invoices/${id}/send`, { paymentTerms, email }),
  );

export const useMarkSent = () =>
  useInvoiceMutation(
    ({ id, paymentTerms, how, pdfDataUrl }: { id: number; paymentTerms: string; how?: string; pdfDataUrl: string }) =>
      api.post<Invoice>(`/invoices/${id}/mark-sent`, { paymentTerms, pdfDataUrl, ...(how ? { how } : {}) }),
  );

export const useResendInvoice = () =>
  useInvoiceMutation(({ id, email }: { id: number; email: EmailPayload }) =>
    api.post<{ ok: true }>(`/invoices/${id}/resend`, { email }),
  );

export type NewPayment = { amount: number; paidOn: string; method: string; reference?: string };
export const useAddPayment = () =>
  useInvoiceMutation(({ id, payment }: { id: number; payment: NewPayment }) =>
    api.post<Invoice>(`/invoices/${id}/payments`, payment),
  );

export const useRemovePayment = () =>
  useInvoiceMutation(({ id, paymentId }: { id: number; paymentId: number }) =>
    api.delete<Invoice>(`/invoices/${id}/payments/${paymentId}`),
  );

export const useMarkUnpaid = () => useInvoiceMutation((id: number) => api.post<Invoice>(`/invoices/${id}/unpaid`));

export type NewCreditNote = {
  creditNumber: string;
  reason: string;
  lines: CreditLine[];
  net: number;
  vat: number;
  /** The credit note PDF, kept with the job's documents. */
  pdfDataUrl: string;
};
export const useRaiseCreditNote = () =>
  useInvoiceMutation(({ id, credit }: { id: number; credit: NewCreditNote }) =>
    api.post<{ creditNote: CreditNote; full: boolean }>(`/invoices/${id}/credit-notes`, credit),
  );

export const useEmailCreditNote = () =>
  useInvoiceMutation(({ id, creditNoteId, email }: { id: number; creditNoteId: number; email: EmailPayload }) =>
    api.post<{ ok: true }>(`/invoices/${id}/credit-notes/${creditNoteId}/email`, { email }),
  );

/** One payment reminder email for one client's invoices. */
export const useChaseInvoices = () =>
  useInvoiceMutation(({ invoiceIds, email }: { invoiceIds: number[]; email: EmailPayload }) =>
    api.post<{ chased: number }>('/invoices/chase', { invoiceIds, email }),
  );

/** A statement of account: an email only, nothing else is kept. */
export const useSendStatement = () =>
  useInvoiceMutation((v: { clientId: number; email: EmailPayload }) => api.post<{ ok: true }>('/invoices/statement', v));

/** Adds a file to the job's documents. */
export const useAddJobDocument = (jobId: number) =>
  useInvoiceMutation((f: { filename: string; mimeType: string; dataUrl: string }) =>
    api.post<{ id: number }>(`/jobs/${jobId}/attachments`, { ...f, kind: f.mimeType.startsWith('image/') ? 'photo' : 'doc' }),
  );

/** The job's invoice: the latest one that is not void (GET /jobs/:id lists them newest first). */
export const jobInvoiceOf = (job: Pick<JobDetail, 'invoices'> | undefined) =>
  (job?.invoices ?? []).find((i) => i.status !== 'VOID');
