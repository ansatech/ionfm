import type { InvoiceRow } from './invoicesApi';

export type InvoiceView = 'draft' | 'sent' | 'overdue' | 'paid' | 'credited' | 'void';

/** List statuses in order, with the prototype's IVST colours (dot, background, ink). */
export const INVOICE_VIEWS: { key: InvoiceView; label: string; c: [string, string, string] }[] = [
  { key: 'draft', label: 'Draft', c: ['#9AA19A', '#EFF0EE', '#4C514B'] },
  { key: 'sent', label: 'Sent', c: ['#3D7CC0', '#E3EEF8', '#24527F'] },
  { key: 'overdue', label: 'Overdue', c: ['#D64545', '#FCEBEA', '#A92F2F'] },
  { key: 'paid', label: 'Paid', c: ['#2E9A5B', '#E3F4EA', '#1C6B3D'] },
  { key: 'credited', label: 'Credited', c: ['#7A62C2', '#F0EBFA', '#5A4596'] },
  { key: 'void', label: 'Void', c: ['#C3C7BF', '#F3F4F1', '#74786F'] },
];

export const INVOICE_VIEW = Object.fromEntries(INVOICE_VIEWS.map((s) => [s.key, s])) as Record<
  InvoiceView,
  (typeof INVOICE_VIEWS)[number]
>;

const DAY = 864e5;

/** Whole days from today to the date: negative once it has passed (the prototype's daysTo). */
export const daysTo = (iso: string, now: number) =>
  Math.round((new Date(iso).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / DAY);

/** Waiting on payment: sent, part paid or overdue. */
export const isUnpaid = (inv: Pick<InvoiceRow, 'status'>) => ['SENT', 'PARTIAL', 'OVERDUE'].includes(inv.status);

/** How the list shows an invoice: an unpaid one past its due date is overdue. */
export function viewOf(inv: Pick<InvoiceRow, 'status' | 'dueDate'>, now: number): InvoiceView {
  switch (inv.status) {
    case 'DRAFT':
      return 'draft';
    case 'PAID':
      return 'paid';
    case 'CREDITED':
      return 'credited';
    case 'VOID':
      return 'void';
    default:
      return inv.status === 'OVERDUE' || (inv.dueDate && daysTo(inv.dueDate, now) < 0) ? 'overdue' : 'sent';
  }
}

/** What is still owed after payments and credit notes. */
export function balanceOf(inv: Pick<InvoiceRow, 'status' | 'total' | 'paidAmount' | 'creditNotes'>) {
  if (inv.status === 'PAID' || inv.status === 'VOID' || inv.status === 'CREDITED') return 0;
  const credited = inv.creditNotes.reduce((s, c) => s + c.amount, 0);
  return Math.max(0, Number((inv.total - (inv.paidAmount || 0) - credited).toFixed(2)));
}

/** "Church Alley, L1 3DD", or the client when the invoice has no job. */
export const placeOfInvoice = (inv: Pick<InvoiceRow, 'job' | 'client'>) =>
  inv.job ? [inv.job.site.name, inv.job.site.postcode].filter(Boolean).join(', ') : inv.client.name;

export const orderRefOf = (inv: Pick<InvoiceRow, 'job'>) =>
  inv.job?.orderRef && inv.job.orderRef !== 'None' ? inv.job.orderRef : '';

export function reminderText(o: {
  invoiceNumber: string;
  place: string;
  total: string;
  due: string;
  overdue: boolean;
}) {
  return {
    subject: `Reminder: invoice ${o.invoiceNumber}, ${o.place}`,
    body: `Hi,\n\nOur invoice ${o.invoiceNumber} for ${o.total} ${o.overdue ? 'was due' : 'is due'} on ${o.due} and is showing as unpaid.\n\nA copy is attached. Could you let me know when we can expect payment?\n\nThanks,\n\nION Group`,
  };
}
