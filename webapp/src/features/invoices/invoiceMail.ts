import { createElement } from 'react';
import { pdfDataUrl } from '../../lib/textPdf';
import type { RecordContact } from '../clients/clientsApi';
import { repAddr } from '../jobs/job/invoice/invoiceMath';
import { dmy, gbp } from '../jobs/jobList';
import type { MailComposeProps } from '../mail/MailCompose';
import { fnMails, roleWho } from '../mail/roles';
import { InvoiceDocument } from './InvoiceDocuments';
import { invoicePdf, statementPdf } from './invoiceDocs';
import { docJobOfRow, dueOf, owedOn, rowDoc, viewOf } from './invoiceMeta';
import type { InvoiceRow } from './invoicesApi';

export type JobRow = InvoiceRow & { job: NonNullable<InvoiceRow['job']> };
export type BuildMail = (contacts: RecordContact[]) => Omit<MailComposeProps, 'contacts' | 'onClose'>;

const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const pdfAtt = (x: JobRow) => {
  const d = rowDoc(x);
  return {
    name: `Invoice ${x.invoiceNumber}.pdf`,
    dataUrl: pdfDataUrl(invoicePdf(d)),
    preview: () => createElement(InvoiceDocument, { d }),
  };
};
export const sentToOf = (x: InvoiceRow, contacts: RecordContact[]) =>
  x.sentTo?.length ? x.sentTo : fnMails(contacts, 'Invoices', [x.client.invoiceEmail]);

/** The prototype's ivChase: one invoice's payment reminder. */
export const reminderMail =
  (x: JobRow, send: (ids: number[], email: Parameters<MailComposeProps['onSend']>[0]) => Promise<unknown>): BuildMail =>
  (contacts) => {
    const due = dueOf(x) ?? new Date().toISOString();
    return {
      title: 'Send payment reminder',
      fn: 'Invoices',
      to: sentToOf(x, contacts).join(', '),
      subject: `Reminder: invoice ${x.invoiceNumber}, ${repAddr(docJobOfRow(x).site)}`,
      atts: [pdfAtt(x)],
      body: `Hi,\n\nOur invoice ${x.invoiceNumber} for ${gbp(x.total)} was due on ${dmy(due)} and is showing as unpaid.\n\nA copy is attached. Could you let me know when we can expect payment?\n\nThanks,\n\nION Group`,
      onSend: (email) => send([x.id], email),
    };
  };

/** The prototype's stmtRows: unpaid invoices with something owed, soonest due first. */
export function statementRows(rows: InvoiceRow[], clientId: number, now: number) {
  return rows
    .filter((x) => x.client.id === clientId && ['sent', 'overdue'].includes(viewOf(x, now)))
    .map((x) => ({ x, bal: owedOn(x), overdue: viewOf(x, now) === 'overdue', due: dueOf(x) }))
    .filter((o) => o.bal > 0)
    .sort((a, b) => (a.due ? Date.parse(a.due) : 0) - (b.due ? Date.parse(b.due) : 0));
}

/** The prototype's stmtSend: a statement of account, with the PDF. */
export const statementMail =
  (
    client: InvoiceRow['client'],
    L: ReturnType<typeof statementRows>,
    send: (email: Parameters<MailComposeProps['onSend']>[0]) => Promise<unknown>,
  ): BuildMail =>
  (contacts) => {
    const now = new Date();
    const tot = L.reduce((a, o) => a + o.bal, 0);
    const over = L.filter((o) => o.overdue).reduce((a, o) => a + o.bal, 0);
    const m = roleWho(contacts, 'Statements').main ?? roleWho(contacts, 'Invoices').main;
    const terms = `${client.paymentTermsDays ?? 30} days`;
    const lines = L.map(
      (o) =>
        `${o.x.invoiceNumber}, job ${o.x.job?.jobNumber ?? ''}${o.due ? ', due ' + dmy(o.due) : ''}, ${gbp(o.bal)}${o.overdue ? ', overdue' : ''}`,
    ).join('\n');
    const bytes = statementPdf({
      clientName: client.name,
      clientEmail: m?.email ?? client.invoiceEmail ?? '',
      date: now.toISOString(),
      terms,
      rows: L.map((o) => ({
        invoiceNumber: o.x.invoiceNumber,
        jobNumber: o.x.job?.jobNumber ?? null,
        due: o.due,
        balance: o.bal,
        overdue: o.overdue,
      })),
    });
    return {
      title: 'Send statement',
      fn: 'Statements',
      to: m?.email || client.invoiceEmail || '',
      subject: `Statement of account, ${client.name}, ${dmy(now.toISOString())}`,
      body: `Hi${m?.name ? ' ' + m.name.split(' ')[0] : ''},\n\nPlease find your statement of account attached, as at ${dmy(now.toISOString())}.\n\nInvoices still to pay:\n${lines}\n\nTotal outstanding: ${gbp(tot)}${over ? `\nOf which overdue: ${gbp(over)}` : ''}\n\nOur terms are ${terms}. If anything here does not match your records, reply to this email and we will look into it.\n\nThanks,`,
      atts: [{ name: `Statement, ${client.name}, ${ymd(now)}.pdf`, dataUrl: pdfDataUrl(bytes) }],
      onSend: send,
    };
  };
