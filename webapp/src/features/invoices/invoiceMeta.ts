import { dueFrom, invoiceDoc, sentLines, type DocJob } from '../jobs/job/invoice/invoiceMath';
import type { InvoiceRow } from './invoicesApi';

export type InvoiceView = 'draft' | 'sent' | 'overdue' | 'paid' | 'credited' | 'void';
type ListView = Exclude<InvoiceView, 'void'>;

/** List statuses in order, with the prototype's IVST colours (dot, background, ink). */
export const INVOICE_VIEWS: { key: ListView; label: string; c: [string, string, string] }[] = [
  { key: 'draft', label: 'Draft', c: ['#9AA19A', '#EFF0EE', '#4C514B'] },
  { key: 'sent', label: 'Sent', c: ['#3D7CC0', '#E3EEF8', '#24527F'] },
  { key: 'overdue', label: 'Overdue', c: ['#D64545', '#FCEBEA', '#A92F2F'] },
  { key: 'paid', label: 'Paid', c: ['#2E9A5B', '#E3F4EA', '#1C6B3D'] },
  { key: 'credited', label: 'Credited', c: ['#7A62C2', '#F0EBFA', '#5A4596'] },
];

export const INVOICE_VIEW = Object.fromEntries(INVOICE_VIEWS.map((s) => [s.key, s])) as Record<
  ListView,
  (typeof INVOICE_VIEWS)[number]
>;

const DAY = 864e5;

/** Whole days from today to the date: negative once it has passed (the prototype's daysTo). */
export const daysTo = (iso: string, now: number) =>
  Math.round((new Date(iso).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / DAY);

/** The due date: saved when sent, else from the sent date and terms. */
export const dueOf = (inv: Pick<InvoiceRow, 'status' | 'dueDate' | 'sentAt' | 'paymentTerms'>) =>
  inv.status === 'DRAFT'
    ? null
    : (inv.dueDate ?? (inv.sentAt ? dueFrom(new Date(inv.sentAt), inv.paymentTerms).toISOString() : null));

/** How the list shows an invoice: an unpaid one past its due date is overdue. */
export function viewOf(inv: Pick<InvoiceRow, 'status' | 'dueDate' | 'sentAt' | 'paymentTerms'>, now: number): InvoiceView {
  switch (inv.status) {
    case 'DRAFT':
      return 'draft';
    case 'PAID':
      return 'paid';
    case 'CREDITED':
      return 'credited';
    case 'VOID':
      return 'void';
    default: {
      const due = dueOf(inv);
      return inv.status === 'OVERDUE' || (due && daysTo(due, now) < 0) ? 'overdue' : 'sent';
    }
  }
}

/**
 * What is left to pay once something has been paid or credited, else null (the prototype's
 * ivBal): the list only says "left to pay" then.
 */
export function ivBal(inv: Pick<InvoiceRow, 'status' | 'total' | 'payments' | 'creditNotes'>) {
  const p = inv.payments.reduce((a, x) => a + x.amount, 0);
  const c = inv.creditNotes.reduce((a, x) => a + x.amount, 0);
  if ((!p && !c) || inv.status === 'PAID') return null;
  return Math.max(0, Number((inv.total - p - c).toFixed(2)));
}
/** What the client owes on it. */
export const owedOn = (inv: Parameters<typeof ivBal>[0]) => ivBal(inv) ?? inv.total;

export const orderRefOf = (inv: Pick<InvoiceRow, 'job'>) =>
  inv.job?.orderRef && inv.job.orderRef !== 'None' ? inv.job.orderRef : '';

/** The invoice and credit note documents' view of the row's job. */
export const docJobOfRow = (x: InvoiceRow & { job: NonNullable<InvoiceRow['job']> }): DocJob => ({
  jobNumber: x.job.jobNumber,
  orderRef: x.job.orderRef,
  site: { name: x.job.site.name, address: x.job.site.address, postcode: x.job.site.postcode },
  client: { name: x.client.name, invoiceEmail: x.client.invoiceEmail },
});

export const rowDoc = (x: InvoiceRow & { job: NonNullable<InvoiceRow['job']> }) =>
  invoiceDoc(docJobOfRow(x), x, sentLines(x), x.status === 'DRAFT' ? { terms: x.paymentTerms, now: new Date() } : undefined);
