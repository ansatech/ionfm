import type { RecordContact } from '../clients/clientsApi';
import type { DocSite, QuoteDocData } from '../invoices/invoiceDocs';
import type { CostLine } from '../jobs/job/costs/costApi';
import { buildLines, repAddr } from '../jobs/job/invoice/invoiceMath';
import { dmy } from '../jobs/jobList';
import { roleWho } from '../mail/roles';

/** Client contacts who get quotes, the main one first. */
export const quoteContacts = (contacts: RecordContact[]) => {
  const w = roleWho(contacts, 'Quotes');
  return w.main ? [w.main, ...w.others] : w.others;
};

/** What the quote document and emails need of the quote. */
export type QuoteDocJob = {
  jobNumber: number;
  name: string;
  orderRef: string | null;
  description: string | null;
  quoteSentAt: string | null;
  quoteRevision: number;
  client: { name: string; invoiceEmail?: string | null };
  site: DocSite;
  costLines?: CostLine[];
};

export function quoteDocData(job: QuoteDocJob, contacts: RecordContact[], date: Date): QuoteDocData {
  return {
    jobNumber: job.jobNumber,
    date: date.toISOString(),
    clientName: job.client.name,
    orderRef: job.orderRef && job.orderRef !== 'None' ? job.orderRef : '',
    site: job.site,
    attention: quoteContacts(contacts)[0]?.name ?? '',
    name: job.name,
    works: job.description ?? '',
    // Billable costs, as the invoice builds them (the prototype's qDocHtml uses invFinal).
    lines: buildLines(job.costLines ?? [], 'item', null),
  };
}

/** The PDF a send attaches: "Quote QU-12.pdf", then "Quote QU-12 rev 2.pdf" once it has been sent. */
export const nextQuoteFile = (job: Pick<QuoteDocJob, 'jobNumber' | 'quoteSentAt' | 'quoteRevision'>) =>
  `Quote QU-${job.jobNumber}${job.quoteSentAt ? ` rev ${(job.quoteRevision || 1) + 1}` : ''}.pdf`;

/** The PDF last sent, which a chase attaches. */
export const sentQuoteFile = (job: Pick<QuoteDocJob, 'jobNumber' | 'quoteRevision'>) =>
  `Quote QU-${job.jobNumber}${(job.quoteRevision || 1) > 1 ? ` rev ${job.quoteRevision}` : ''}.pdf`;

/** The prototype's qSendOpen text. */
export function sendEmailText(job: Pick<QuoteDocJob, 'jobNumber' | 'quoteSentAt' | 'site'>) {
  const addr = repAddr(job.site);
  return {
    subject: `${job.quoteSentAt ? 'Revised quote' : 'Quote'} QU-${job.jobNumber} - ${addr}`,
    body: `Hi,\n\nPlease see ${job.quoteSentAt ? 'our revised quote' : 'quote'} attached for ${addr}.\n\nIf you would like to proceed please provide a Purchase Order Number.\n\nThanks,\n\nION Group`,
  };
}

/** The prototype's qChase text. */
export function chaseEmailText(job: { jobNumber: number; quoteSentAt: string | null; site: DocSite }) {
  const addr = repAddr(job.site);
  return {
    subject: `Following up: quote QU-${job.jobNumber} - ${addr}`,
    body: `Hi,\n\nJust following up on quote QU-${job.jobNumber} for ${addr}, sent on ${dmy(job.quoteSentAt ?? new Date().toISOString())}. A copy is attached.\n\nIf you would like to proceed please provide a Purchase Order Number.\n\nThanks,\n\nION Group`,
  };
}
