import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../../../api/client';
import { useCurrentUser } from '../../../../api/auth';
import { mockInvoices, useMockInvoices, type MockJob } from '../../../../mock/invoiceMock';
import type { EmailPayload } from '../../../mail/mailTypes';
import type { CreditLine, DocLine } from '../../../invoices/invoiceDocs';
import { jobKeys } from '../../jobsApi';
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

/** Who is acting, for the activity log and the email's sender. */
function useWho() {
  const me = useCurrentUser().data;
  return { name: me?.name ?? '', email: me?.email ?? '' };
}

/**
 * Invoices run on the in-browser mock for now (src/mock/invoiceMock.ts). A short wait stands in
 * for the request, so buttons show their busy state as they will with the API.
 */
function useInvoiceMutation<V, R = unknown>(fn: (v: V, who: { name: string; email: string }) => R) {
  const qc = useQueryClient();
  const who = useWho();
  return useMutation({
    mutationFn: async (v: V) => {
      await new Promise((r) => setTimeout(r, 150));
      return fn(v, who);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: jobKeys.all }),
  });
}

/** Moves the job to Invoiced, as sending does in the prototype (a real API call). */
function useJobInvoiced() {
  return (jobId: number) => api.patch(`/jobs/${jobId}`, { status: 'INVOICED' }).catch(() => undefined);
}

/** Opening the Invoice tab: the draft, new or already started. */
export const useCreateInvoiceFromJob = () =>
  useInvoiceMutation(({ job, lines }: { job: MockJob; lines: DocLine[] }) => mockInvoices.createFromJob(job, lines));

export type DraftPatch = { layout?: 'item' | 'sum'; lineOrder?: string[]; paymentTerms?: string };
export const useUpdateDraft = () =>
  useInvoiceMutation(({ id, patch }: { id: number; patch: DraftPatch }, who) => mockInvoices.updateDraft(id, patch, who));

type Finalise = { id: number; jobId: number; lines: DocLine[]; paymentTerms: string };
export const useSendInvoice = () => {
  const invoiced = useJobInvoiced();
  return useInvoiceMutation(
    async ({ id, jobId, lines, paymentTerms, email, docNames }: Finalise & { email: EmailPayload; docNames: string[] }, who) => {
      const inv = mockInvoices.send(id, lines, paymentTerms, email, who, docNames);
      await invoiced(jobId);
      return inv;
    },
  );
};

export const useMarkSent = () => {
  const invoiced = useJobInvoiced();
  return useInvoiceMutation(async ({ id, jobId, lines, paymentTerms, how }: Finalise & { how?: string }, who) => {
    const inv = mockInvoices.markSent(id, lines, paymentTerms, who, how);
    await invoiced(jobId);
    return inv;
  });
};

export const useResendInvoice = () =>
  useInvoiceMutation(({ id, email }: { id: number; email: EmailPayload }, who) => mockInvoices.resend(id, email, who));

export type NewPayment = { amount: number; paidOn: string; method: string; reference?: string };
export const useAddPayment = () =>
  useInvoiceMutation(({ id, payment }: { id: number; payment: NewPayment }, who) =>
    mockInvoices.addPayment(id, { ...payment, reference: payment.reference ?? null }, who),
  );

export const useRemovePayment = () =>
  useInvoiceMutation(({ id, paymentId }: { id: number; paymentId: number }, who) =>
    mockInvoices.removePayment(id, paymentId, who),
  );

export const useMarkUnpaid = () => useInvoiceMutation((id: number, who) => mockInvoices.markUnpaid(id, who));

export type NewCreditNote = { creditNumber: string; reason: string; lines: CreditLine[]; net: number; vat: number };
export const useRaiseCreditNote = () =>
  useInvoiceMutation(({ id, credit }: { id: number; credit: NewCreditNote }, who) =>
    mockInvoices.raiseCreditNote(id, credit, who),
  );

export const useEmailCreditNote = () =>
  useInvoiceMutation(({ id, creditNoteId, email }: { id: number; creditNoteId: number; email: EmailPayload }, who) =>
    mockInvoices.emailCreditNote(id, creditNoteId, email, who),
  );

/** One payment reminder email for one client's invoices. */
export const useChaseInvoices = () =>
  useInvoiceMutation(({ invoiceIds, email }: { invoiceIds: number[]; email: EmailPayload }, who) =>
    mockInvoices.chase(invoiceIds, email, who),
  );

/** A statement is an email only: nothing is kept. */
export const useSendStatement = () =>
  useInvoiceMutation((v: { clientId: number; email: EmailPayload }) => ({ ok: true, clientId: v.clientId }));

/** Adds a file to the job's documents. */
export const useAddJobDocument = (jobId: number) =>
  useInvoiceMutation((f: { filename: string; mimeType: string; dataUrl: string }) =>
    api.post<{ id: number }>(`/jobs/${jobId}/attachments`, { ...f, kind: f.mimeType.startsWith('image/') ? 'photo' : 'doc' }),
  );

/** The job's invoice: the latest one that is not void. */
export function useJobInvoice(jobId: number) {
  const all = useMockInvoices();
  return [...all].reverse().find((i) => i.job?.id === jobId && i.status !== 'VOID');
}
