import { textPdf, wrap } from '../../lib/textPdf';
import type { VatCode } from '../jobs/job/costs/costApi';
import { dmy, gbp } from '../jobs/jobList';

/** A line on an invoice or quote document. */
export type DocLine = { key: string; description: string; qty: number; unit: string; unitPrice: number; vatCode: VatCode };
export type DocSite = { name: string; address: string | null; postcode: string | null };

export type InvoiceDocData = {
  invoiceNumber: string;
  /** Sent date, or today on a draft. */
  date: string;
  clientName: string;
  clientEmail: string;
  site: DocSite;
  jobNumber: number;
  orderRef: string;
  terms: string;
  due: string;
  lines: DocLine[];
};

/** A credited line (the prototype's credit note lines). */
export type CreditLine = { d: string; amt: number; full: boolean; qty?: number | null; u?: number | null; extra?: boolean };

export type CreditDocData = {
  creditNumber: string;
  date: string;
  clientName: string;
  clientEmail: string;
  site: DocSite;
  jobNumber: number;
  orderRef: string;
  invoiceNumber: string;
  invoiceDate: string;
  lines: CreditLine[];
  net: number;
  vat: number;
  amount: number;
  why: string;
};

export const FOOTER =
  'ION Facilities Management Group Ltd, Unit 16 North Mersey Business Centre, Woodward Road, Kirkby L33 7UY. 0330 043 0316';

export const siteLine = (s: DocSite) => [s.address, s.postcode].filter(Boolean).join(', ');
export const lineNet = (l: { qty: number; unitPrice: number }) => l.qty * l.unitPrice;

/** Net, VAT (20% on standard-rated lines) and total, as the prototype's vatOf. */
export function docTotals(lines: DocLine[]) {
  const net = lines.reduce((a, l) => a + lineNet(l), 0);
  const vat = lines.filter((l) => (l.vatCode || 'std') === 'std').reduce((a, l) => a + lineNet(l), 0) * 0.2;
  return { net, vat, total: net + vat };
}

/** The prototype's invPdf. */
export function invoicePdf(d: InvoiceDocData) {
  const { net, vat } = docTotals(d.lines);
  return textPdf((T, R, ops) => {
    ops.push('0.557 0.753 0.267 rg 40 772 515 3 re f 0 0 0 rg');
    T(40, 790, 'ION Group', 20, true);
    R(555, 796, 'Invoice ' + d.invoiceNumber, 14, true);
    R(555, 782, dmy(d.date), 9);
    let y = 745;
    T(40, y, 'Bill to', 8, true);
    T(300, y, 'Site', 8, true);
    y -= 14;
    T(40, y, d.clientName, 11, true);
    T(300, y, d.site.name || '', 11, true);
    y -= 13;
    T(40, y, d.clientEmail, 10);
    T(300, y, siteLine(d.site), 10);
    y -= 24;
    T(40, y, 'Job', 8, true);
    T(300, y, 'Payment terms', 8, true);
    y -= 14;
    T(40, y, 'Job ' + d.jobNumber + (d.orderRef ? ', order no. ' + d.orderRef : ''), 10, true);
    T(300, y, `${d.terms}, due ${dmy(d.due)}`, 10, true);
    y -= 30;
    ops.push(`0.93 0.94 0.92 rg 40 ${y - 6} 515 20 re f 0 0 0 rg`);
    T(46, y, 'Description', 9, true);
    R(400, y, 'Qty', 9, true);
    R(480, y, 'Unit', 9, true);
    R(549, y, 'Amount', 9, true);
    y -= 22;
    for (const l of d.lines) {
      const dd = l.description + (l.vatCode === 'drc' ? ' (RC)' : '');
      T(46, y, dd.length > 58 ? dd.slice(0, 57) + '...' : dd, 10);
      R(400, y, String(l.qty) + (l.unit ? ' ' + l.unit : ''), 10);
      R(480, y, gbp(l.unitPrice), 10);
      R(549, y, gbp(lineNet(l)), 10);
      y -= 18;
    }
    ops.push(`0.85 0.86 0.84 RG 40 ${y + 8} m 555 ${y + 8} l S`);
    y -= 8;
    (
      [
        ['Net', net],
        ['VAT', vat],
        ['Total', net + vat],
      ] as const
    ).forEach(([l, v], k) => {
      R(480, y, l, 10, k === 2);
      R(549, y, gbp(v), 10, k === 2);
      y -= 16;
    });
    if (d.lines.some((l) => l.vatCode === 'drc')) {
      y -= 8;
      T(40, y, 'Reverse charge: customer to account to HMRC for the VAT on items marked (RC).', 9);
    }
    y -= 20;
    T(40, y, `Please quote ${d.invoiceNumber} with your payment.`, 10, true);
    T(40, 40, FOOTER, 8);
  });
}

/** The prototype's cnPdf. */
export function creditNotePdf(c: CreditDocData) {
  return textPdf((T, R, ops) => {
    ops.push('0.557 0.753 0.267 rg 40 772 515 3 re f 0 0 0 rg');
    T(40, 790, 'ION Group', 20, true);
    R(555, 796, 'Credit note ' + c.creditNumber, 14, true);
    R(555, 782, dmy(c.date), 9);
    let y = 745;
    T(40, y, 'Credit to', 8, true);
    T(300, y, 'Site', 8, true);
    y -= 14;
    T(40, y, c.clientName, 11, true);
    T(300, y, c.site.name || '', 11, true);
    y -= 13;
    T(40, y, c.clientEmail, 10);
    T(300, y, siteLine(c.site), 10);
    y -= 24;
    T(40, y, 'Job', 8, true);
    T(300, y, 'Against invoice', 8, true);
    y -= 14;
    T(40, y, 'Job ' + c.jobNumber + (c.orderRef ? ', order no. ' + c.orderRef : ''), 10, true);
    T(300, y, `${c.invoiceNumber}, dated ${dmy(c.invoiceDate)}`, 10, true);
    y -= 30;
    ops.push(`0.93 0.94 0.92 rg 40 ${y - 6} 515 20 re f 0 0 0 rg`);
    T(46, y, 'Description', 9, true);
    R(400, y, 'Qty', 9, true);
    R(480, y, 'Unit', 9, true);
    R(549, y, 'Credit', 9, true);
    y -= 22;
    for (const l of c.lines) {
      const dd2 = l.d + (l.extra || l.full ? '' : ' (part credit)');
      T(46, y, dd2.length > 58 ? dd2.slice(0, 57) + '...' : dd2, 10);
      if (l.qty != null) R(400, y, String(l.qty), 10);
      if (l.u != null) R(480, y, gbp(l.u), 10);
      R(549, y, '-' + gbp(l.amt), 10);
      y -= 18;
    }
    ops.push(`0.85 0.86 0.84 RG 40 ${y + 8} m 555 ${y + 8} l S`);
    y -= 8;
    (
      [
        ['Net', c.net],
        ['VAT', c.vat],
        ['Total credit', c.amount],
      ] as const
    ).forEach(([l, v], k) => {
      R(480, y, l, 10, k === 2);
      R(549, y, '-' + gbp(v), 10, k === 2);
      y -= 16;
    });
    if (c.why) {
      y -= 14;
      T(40, y, 'Reason', 8, true);
      y -= 14;
      T(40, y, c.why.length > 95 ? c.why.slice(0, 94) + '...' : c.why, 10);
    }
    y -= 22;
    T(40, y, `This credit comes off invoice ${c.invoiceNumber}. Nothing needs to be paid against this document.`, 10, true);
    T(40, 40, FOOTER, 8);
  });
}

export type QuoteDocData = {
  jobNumber: number;
  date: string;
  clientName: string;
  orderRef: string;
  site: DocSite;
  attention: string;
  name: string;
  works: string;
  lines: DocLine[];
};

/** The quote as a PDF to attach, laid out as the prototype's invPdf and qDocHtml. */
export function quotePdf(q: QuoteDocData) {
  const { net, vat } = docTotals(q.lines);
  return textPdf((T, R, ops) => {
    ops.push('0.557 0.753 0.267 rg 40 772 515 3 re f 0 0 0 rg');
    T(40, 790, 'ION Group', 20, true);
    R(555, 796, 'Quote QU-' + q.jobNumber, 14, true);
    R(555, 782, dmy(q.date), 9);
    let y = 745;
    T(40, y, 'Client', 8, true);
    T(300, y, 'Site', 8, true);
    y -= 14;
    T(40, y, q.clientName, 11, true);
    T(300, y, q.site.name || '', 11, true);
    y -= 13;
    if (q.orderRef) T(40, y, 'Order no. ' + q.orderRef, 10);
    T(300, y, siteLine(q.site), 10);
    if (q.attention || q.name) {
      y -= 24;
      if (q.attention) T(40, y, 'For the attention of', 8, true);
      if (q.name) T(300, y, 'Quote', 8, true);
      y -= 14;
      if (q.attention) T(40, y, q.attention, 10, true);
      if (q.name) T(300, y, q.name.length > 46 ? q.name.slice(0, 45) + '...' : q.name, 10, true);
    }
    y -= 26;
    T(40, y, 'Quoted works', 8, true);
    y -= 14;
    for (const line of wrap(q.works || '', 95).slice(0, 14)) {
      T(40, y, line, 10);
      y -= 13;
    }
    y -= 16;
    if (q.lines.length) {
      ops.push(`0.93 0.94 0.92 rg 40 ${y - 6} 515 20 re f 0 0 0 rg`);
      T(46, y, 'Item', 9, true);
      R(400, y, 'Qty', 9, true);
      R(480, y, 'Price', 9, true);
      R(549, y, 'Total', 9, true);
      y -= 22;
      for (const l of q.lines) {
        T(46, y, l.description.length > 58 ? l.description.slice(0, 57) + '...' : l.description, 10);
        R(400, y, String(+(+l.qty).toFixed(2)) + (l.unit ? ' ' + l.unit : ''), 10);
        R(480, y, gbp(l.unitPrice), 10);
        R(549, y, gbp(lineNet(l)), 10);
        y -= 18;
      }
      ops.push(`0.85 0.86 0.84 RG 40 ${y + 8} m 555 ${y + 8} l S`);
      y -= 8;
      (
        [
          ['Net', net],
          ['VAT', vat],
          ['Total', net + vat],
        ] as const
      ).forEach(([l, v], k) => {
        R(480, y, l, 10, k === 2);
        R(549, y, gbp(v), 10, k === 2);
        y -= 16;
      });
    } else {
      T(40, y, 'No prices on this quote yet.', 10);
      y -= 16;
    }
    y -= 20;
    T(40, y, 'This quote is valid for 30 days. If you would like to proceed, please provide a purchase order number.', 10, true);
    T(40, 40, FOOTER, 8);
  });
}

export type StatementRow = { invoiceNumber: string; jobNumber: number | null; due: string | null; balance: number; overdue: boolean };

/** Statement of account, in the same layout. */
export function statementPdf(s: { clientName: string; clientEmail: string; date: string; terms: string; rows: StatementRow[] }) {
  const total = s.rows.reduce((a, r) => a + r.balance, 0);
  const over = s.rows.filter((r) => r.overdue).reduce((a, r) => a + r.balance, 0);
  return textPdf((T, R, ops) => {
    ops.push('0.557 0.753 0.267 rg 40 772 515 3 re f 0 0 0 rg');
    T(40, 790, 'ION Group', 20, true);
    R(555, 796, 'Statement of account', 14, true);
    R(555, 782, dmy(s.date), 9);
    let y = 745;
    T(40, y, 'Client', 8, true);
    T(300, y, 'Payment terms', 8, true);
    y -= 14;
    T(40, y, s.clientName, 11, true);
    T(300, y, s.terms, 11, true);
    y -= 13;
    T(40, y, s.clientEmail, 10);
    y -= 30;
    ops.push(`0.93 0.94 0.92 rg 40 ${y - 6} 515 20 re f 0 0 0 rg`);
    T(46, y, 'Invoice', 9, true);
    T(160, y, 'Job', 9, true);
    R(400, y, 'Due', 9, true);
    R(549, y, 'Still to pay', 9, true);
    y -= 22;
    for (const r of s.rows) {
      T(46, y, r.invoiceNumber, 10);
      T(160, y, r.jobNumber ? 'Job ' + r.jobNumber : '', 10);
      R(400, y, (r.due ? dmy(r.due) : 'On receipt') + (r.overdue ? ', overdue' : ''), 10);
      R(549, y, gbp(r.balance), 10);
      y -= 18;
    }
    ops.push(`0.85 0.86 0.84 RG 40 ${y + 8} m 555 ${y + 8} l S`);
    y -= 8;
    R(480, y, 'Total outstanding', 10, true);
    R(549, y, gbp(total), 10, true);
    if (over) {
      y -= 16;
      R(480, y, 'Of which overdue', 10);
      R(549, y, gbp(over), 10);
    }
    y -= 28;
    T(40, y, 'Please quote the invoice numbers with your payment.', 10, true);
    T(40, 40, FOOTER, 8);
  });
}
