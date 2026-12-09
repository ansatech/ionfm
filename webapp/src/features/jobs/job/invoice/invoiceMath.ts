import type { CreditDocData, DocLine, DocSite, InvoiceDocData } from '../../../invoices/invoiceDocs';
import type { CostLine, VatCode } from '../costs/costApi';
import type { JobAttachment, JobDetail } from '../jobApi';
import type { MockJob } from '../../../../mock/invoiceMock';
import type { CreditNote, Invoice } from './invoiceApi';

export const TERMS = ['7 days', '14 days', '30 days', '30 days end of month', '60 days'];

/** Due date for terms like "30 days" or "30 days end of month" (the prototype's dueFrom). */
export function dueFrom(from: Date, terms: string) {
  const days = Number.parseInt(terms, 10) || 30;
  const d = new Date(from.getTime() + days * 86_400_000);
  return /end of month/i.test(terms) ? new Date(d.getFullYear(), d.getMonth() + 1, 0) : d;
}

/** A draft line, with the cost group it came from (for VAT on a summary line). */
export type DraftLine = DocLine & { group: string };

const GROUPS: [string, string[]][] = [
  ['Quoted works', ['quote']],
  ['Labour', ['time', 'labour', 'sub']],
  ['Materials', ['item', 'oneoff', 'app', 'po', 'van']],
];
const SUMMARY_LABEL: Record<string, string> = {
  'Quoted works': 'Works as quoted',
  Labour: 'Labour',
  Materials: 'Materials and parts',
  Subcontractors: 'Specialist works',
  Other: 'Other',
};
export const groupOf = (kind: string) => GROUPS.find(([, k]) => k.includes(kind))?.[0] ?? 'Other';
export const kindsOf = (group: string) => GROUPS.find(([g]) => g === group)?.[1] ?? [];
const groupRank = (g: string) => ({ 'Quoted works': 0, Labour: 1 })[g] ?? 2;
const round2 = (n: number) => Number(n.toFixed(2));

/**
 * The invoice lines from the job's costs (the prototype's invLines and invFinal): billable lines,
 * itemised or one per group and VAT code, in the order chosen on the draft. Same rules as the API.
 */
export function buildLines(costLines: CostLine[], layout: 'item' | 'sum', order: string[] | null): DraftLine[] {
  const base: DraftLine[] = costLines
    .filter((l) => l.billable && l.qty && l.unitSell)
    .map((l) => ({
      key: String(l.id),
      description: l.description,
      qty: l.qty,
      unitPrice: l.unitSell,
      unit: l.kind === 'time' ? 'hrs' : '',
      vatCode: l.vatCode || 'std',
      group: groupOf(l.kind),
    }));
  let out = base;
  if (layout === 'sum') {
    const byKey = new Map<string, DraftLine>();
    for (const l of base) {
      const key = `sum:${l.group}|${l.vatCode}`;
      const row = byKey.get(key) ?? {
        key,
        description: SUMMARY_LABEL[l.group] ?? 'Other',
        qty: 1,
        unitPrice: 0,
        unit: '',
        vatCode: l.vatCode,
        group: l.group,
      };
      row.unitPrice = round2(row.unitPrice + l.qty * l.unitPrice);
      byKey.set(key, row);
    }
    out = [...byKey.values()];
  }
  const keys = order ?? [];
  const rank = (l: DraftLine) => {
    const i = keys.indexOf(l.key);
    return i < 0 ? 900 + groupRank(l.group) : i;
  };
  return out.slice().sort((a, b) => rank(a) - rank(b));
}

/** A sent invoice's own lines, as document lines. */
export const sentLines = (inv: Pick<Invoice, 'lines'>): DocLine[] =>
  inv.lines.map((l) => ({
    key: String(l.id),
    description: l.description,
    qty: l.qty,
    unitPrice: l.unitPrice,
    unit: l.unit ?? '',
    vatCode: (l.vatCode ?? 'std') as VatCode,
  }));

/** What the invoice and credit note documents need of the job, from the job page or the list. */
export type DocJob = {
  jobNumber: number;
  orderRef: string | null;
  site: DocSite;
  client: { name: string; invoiceEmail?: string | null };
};

export const refOf = (orderRef: string | null | undefined) => (orderRef && orderRef !== 'None' ? orderRef : '');

/** "Church Alley, L1 3DD": how emails name the site (the prototype's repAddr). */
export const repAddr = (site: DocSite) => [site.name, site.postcode].filter(Boolean).join(', ');

export function invoiceDoc(
  job: DocJob,
  inv: Pick<Invoice, 'invoiceNumber' | 'sentAt' | 'paymentTerms' | 'dueDate'>,
  lines: DocLine[],
  draft?: { terms: string; now: Date },
): InvoiceDocData {
  const date = draft ? draft.now.toISOString() : (inv.sentAt ?? new Date().toISOString());
  const terms = draft ? draft.terms : inv.paymentTerms;
  return {
    invoiceNumber: inv.invoiceNumber,
    date,
    clientName: job.client.name,
    clientEmail: job.client.invoiceEmail ?? '',
    site: job.site,
    jobNumber: job.jobNumber,
    orderRef: refOf(job.orderRef),
    terms,
    due: draft ? dueFrom(draft.now, terms).toISOString() : (inv.dueDate ?? dueFrom(new Date(date), terms).toISOString()),
    lines,
  };
}

export function creditDoc(
  job: DocJob,
  inv: Pick<Invoice, 'invoiceNumber' | 'sentAt'>,
  c: Pick<CreditNote, 'creditNumber' | 'amount' | 'net' | 'vat' | 'reason' | 'linesJson' | 'createdAt'>,
): CreditDocData {
  const lines = c.linesJson?.length
    ? c.linesJson
    : [{ d: 'Credit against invoice ' + inv.invoiceNumber, amt: round2(c.amount / 1.2), full: false, extra: true }];
  const net = c.net ?? lines.reduce((a, l) => a + l.amt, 0);
  return {
    creditNumber: c.creditNumber,
    date: c.createdAt,
    clientName: job.client.name,
    clientEmail: job.client.invoiceEmail ?? '',
    site: job.site,
    jobNumber: job.jobNumber,
    orderRef: refOf(job.orderRef),
    invoiceNumber: inv.invoiceNumber,
    invoiceDate: inv.sentAt ?? c.createdAt,
    lines,
    net,
    vat: c.vat ?? round2(c.amount - net),
    amount: c.amount,
    why: c.reason ?? '',
  };
}

/** Payments, credits and what is left (the prototype's ivvState sums). */
export function moneyOf(inv: Pick<Invoice, 'total' | 'payments' | 'creditNotes'>) {
  const paid = round2(inv.payments.reduce((a, p) => a + p.amount, 0));
  const cred = round2(inv.creditNotes.reduce((a, c) => a + c.amount, 0));
  return { paid, cred, bal: Math.max(0, round2(inv.total - paid - cred)) };
}

export const VAT_CHOICES: [VatCode, string][] = [
  ['std', '20% VAT'],
  ['drc', 'Domestic reverse charge'],
  ['zero', 'No VAT'],
];

/** Invoice and credit note PDFs are listed separately, so they are not offered twice. */
export const isMoneyDoc = (d: JobAttachment) =>
  d.kind === 'inv' || d.kind === 'cn' || /^(invoice|credit( note)?)\s/i.test(d.filename);

export const docJobOf = (job: JobDetail): DocJob => {
  const site = job.site as { name?: string; address?: string | null; postcode?: string | null };
  return {
    jobNumber: job.jobNumber,
    orderRef: job.orderRef,
    site: { name: site.name ?? '', address: site.address ?? null, postcode: site.postcode ?? null },
    client: { name: job.client.name, invoiceEmail: job.client.invoiceEmail ?? null },
  };
};

/** What the mock invoices keep of the job, for the Invoices list. */
export const mockJobOf = (job: JobDetail): MockJob => {
  const d = docJobOf(job);
  const c = job.client as { id: number; name: string; paymentTermsDays?: number | null; invoiceEmail?: string | null };
  return {
    id: job.id,
    jobNumber: job.jobNumber,
    name: job.name,
    orderRef: job.orderRef,
    subStatus: job.subStatus ?? null,
    site: { id: (job.site as { id: number }).id, ...d.site },
    client: { id: c.id, name: c.name, paymentTermsDays: c.paymentTermsDays ?? null, invoiceEmail: c.invoiceEmail ?? null },
  };
};
