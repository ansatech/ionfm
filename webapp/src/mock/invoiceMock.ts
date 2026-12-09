/**
 * Invoices with mock behaviour, until the backend is wired: kept in this browser (localStorage).
 * Emails are not sent: each one is recorded on the job's activity, as the prototype's logMail.
 * The functions follow the API the backend will offer (see the wip/invoices-backend branch).
 */
import { useSyncExternalStore } from 'react';
import type { CreditLine } from '../features/invoices/invoiceDocs';
import type { InvoiceRow } from '../features/invoices/invoicesApi';
import type { CreditNote, InvoicePayment } from '../features/jobs/job/invoice/invoiceApi';
import type { DocLine } from '../features/invoices/invoiceDocs';
import { dueFrom } from '../features/jobs/job/invoice/invoiceMath';
import type { JobActivity } from '../features/jobs/job/jobApi';
import { gbp } from '../features/jobs/jobList';
import type { EmailPayload } from '../features/mail/mailTypes';

const KEY = 'ionfm.mock.invoices.v1';
type Act = JobActivity & { jobId: number };
type State = { invoices: InvoiceRow[]; acts: Act[]; seq: number };

const load = (): State => {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? '') as State;
    if (Array.isArray(s.invoices) && Array.isArray(s.acts)) return s;
  } catch {
    /* first visit */
  }
  return { invoices: [], acts: [], seq: 0 };
};

let state = load();
const subs = new Set<() => void>();
const commit = (next: State) => {
  state = next;
  localStorage.setItem(KEY, JSON.stringify(state));
  subs.forEach((f) => f());
};
const subscribe = (f: () => void) => {
  subs.add(f);
  return () => subs.delete(f);
};
const nextId = () => {
  state = { ...state, seq: state.seq + 1 };
  return state.seq;
};

export const useMockInvoices = () => useSyncExternalStore(subscribe, () => state.invoices);
export const useMockActs = () => useSyncExternalStore(subscribe, () => state.acts);

const r2 = (n: number) => Math.round(n * 100) / 100;
const now = () => new Date().toISOString();
const find = (id: number) => {
  const inv = state.invoices.find((i) => i.id === id);
  if (!inv) throw new Error('Invoice not found');
  return inv;
};
const put = (inv: InvoiceRow, acts: Omit<Act, 'id' | 'createdAt'>[] = []) => {
  // Numbered first: nextId moves the counter on in `state`.
  const made = acts.map((a) => ({ ...a, id: nextId(), createdAt: now() }));
  commit({ ...state, invoices: state.invoices.map((i) => (i.id === inv.id ? inv : i)), acts: [...state.acts, ...made] });
};

/** A record of an email, as the job's activity shows it. */
const mailCopy = (from: string, e: EmailPayload, docNames: string[] = []) => ({
  from,
  to: e.to.join(', '),
  ...(e.cc?.length ? { cc: e.cc.join(', ') } : {}),
  ...(e.bcc?.length ? { bcc: e.bcc.join(', ') } : {}),
  subject: e.subject,
  body: e.body,
  atts: [...(e.attachments ?? []).map((a) => a.name), ...docNames],
});
type Who = { name: string; email: string };
const mailAct = (inv: InvoiceRow, who: Who, message: string, e: EmailPayload, docNames?: string[]) => ({
  jobId: inv.job!.id,
  actorName: who.name,
  kind: 'mail',
  message,
  mailJson: mailCopy(who.email, e, docNames),
});
const act = (inv: InvoiceRow, who: Who, kind: string, message: string) => ({
  jobId: inv.job!.id,
  actorName: who.name,
  kind,
  message,
  mailJson: null,
});
const toLine = (e: EmailPayload) =>
  `${e.to.join(', ')}${e.cc?.length ? `, cc ${e.cc.join(', ')}` : ''}${e.bcc?.length ? `, bcc ${e.bcc.join(', ')}` : ''}`;

function totals(lines: DocLine[]) {
  const subtotal = r2(lines.reduce((a, l) => a + l.qty * l.unitPrice, 0));
  const vatAmount = r2(lines.filter((l) => l.vatCode === 'std').reduce((a, l) => a + l.qty * l.unitPrice, 0) * 0.2);
  return { subtotal, vatAmount, total: r2(subtotal + vatAmount) };
}
const asLines = (lines: DocLine[]) =>
  lines.map((l, i) => ({
    id: i + 1,
    description: l.description,
    qty: l.qty,
    unitPrice: l.unitPrice,
    total: r2(l.qty * l.unitPrice),
    unit: l.unit,
    vatCode: l.vatCode,
  }));

/** Paid, credited, part paid or still sent, from what has come in (the backend's settle). */
function settle(inv: InvoiceRow): InvoiceRow {
  const paid = r2(inv.payments.reduce((a, p) => a + p.amount, 0));
  const cred = r2(inv.creditNotes.reduce((a, c) => a + c.amount, 0));
  const done = paid + cred >= inv.total - 0.005;
  const status = done ? (paid > 0 ? 'PAID' : 'CREDITED') : paid > 0 ? 'PARTIAL' : 'SENT';
  return { ...inv, status, paidAmount: paid, paidAt: done ? (inv.paidAt ?? now()) : null };
}

export type MockJob = {
  id: number;
  jobNumber: number;
  name: string;
  orderRef: string | null;
  subStatus: string | null;
  site: { id: number; name: string; address: string | null; postcode: string | null };
  client: InvoiceRow['client'];
};

export const mockInvoices = {
  /** The job's open invoice, or a new draft (the prototype's invInit). */
  createFromJob(job: MockJob, lines: DocLine[]) {
    const open = state.invoices.find((i) => i.job?.id === job.id && i.status !== 'VOID');
    if (open) return open;
    const id = nextId();
    const inv: InvoiceRow = {
      id,
      invoiceNumber: `ION${2400 + state.invoices.length + 1}`,
      status: 'DRAFT',
      ...totals(lines),
      paidAmount: 0,
      dueDate: null,
      sentAt: null,
      paidAt: null,
      chasedAt: null,
      paymentTerms: `${job.client.paymentTermsDays ?? 30} days`,
      layout: 'item',
      lineOrder: null,
      sentTo: null,
      createdBy: '',
      createdAt: now(),
      lines: asLines(lines),
      payments: [],
      creditNotes: [],
      notes: null,
      client: job.client,
      job: { id: job.id, jobNumber: job.jobNumber, name: job.name, orderRef: job.orderRef, subStatus: job.subStatus, site: job.site },
    };
    commit({ ...state, invoices: [...state.invoices, inv] });
    return inv;
  },

  /** Keeps a draft's job details and lines in step with the job, for the Invoices list. */
  syncDraft(id: number, job: MockJob, lines: DocLine[]) {
    const inv = state.invoices.find((i) => i.id === id);
    if (!inv || inv.status !== 'DRAFT') return;
    const next = {
      ...inv,
      ...totals(lines),
      lines: asLines(lines),
      client: job.client,
      job: { id: job.id, jobNumber: job.jobNumber, name: job.name, orderRef: job.orderRef, subStatus: job.subStatus, site: job.site },
    };
    if (JSON.stringify(next) !== JSON.stringify(inv)) put(next);
  },

  updateDraft(id: number, patch: { layout?: 'item' | 'sum'; lineOrder?: string[]; paymentTerms?: string }, who: Who) {
    const inv = find(id);
    const acts = [];
    if (patch.layout && patch.layout !== inv.layout)
      acts.push(act(inv, who, 'edit', `Invoice set to ${patch.layout === 'sum' ? 'summary' : 'itemised'} lines`));
    if (patch.lineOrder) acts.push(act(inv, who, 'edit', 'Invoice lines reordered'));
    const next = { ...inv, ...patch, ...(patch.layout ? { lineOrder: null } : {}) };
    put(next, acts);
    return next;
  },

  /** Sent or marked as sent: the lines are fixed and the due date set. */
  finalise(id: number, lines: DocLine[], terms: string, who: Who, sentTo: string[] | null, how?: string) {
    const inv = find(id);
    const sent = new Date();
    const next: InvoiceRow = {
      ...inv,
      ...totals(lines),
      lines: asLines(lines),
      status: 'SENT',
      sentAt: sent.toISOString(),
      sentTo,
      paymentTerms: terms,
      dueDate: dueFrom(sent, terms).toISOString(),
    };
    const t = totals(lines);
    return { next, base: [act(inv, who, 'inv', `Invoice ${inv.invoiceNumber} for ${gbp(t.total)} synced to QuickBooks, terms ${terms}`)], how };
  },

  send(id: number, lines: DocLine[], terms: string, email: EmailPayload, who: Who, docNames: string[]) {
    const { next, base } = this.finalise(id, lines, terms, who, email.to);
    const n = (email.attachments?.length ?? 0) + docNames.length;
    put(next, [
      ...base,
      mailAct(next, who, `Invoice ${next.invoiceNumber} emailed to ${toLine(email)} with ${n} attachment${n === 1 ? '' : 's'}`, email, docNames),
    ]);
    return next;
  },

  markSent(id: number, lines: DocLine[], terms: string, who: Who, how?: string) {
    const { next, base } = this.finalise(id, lines, terms, who, null, how);
    put(next, [...base, act(next, who, 'inv', `Invoice ${next.invoiceNumber} marked as sent without emailing${how ? `, ${how}` : ''}`)]);
    return next;
  },

  resend(id: number, email: EmailPayload, who: Who) {
    const inv = find(id);
    put(inv, [mailAct(inv, who, `Invoice ${inv.invoiceNumber} resent to ${toLine(email)}`, email)]);
    return inv;
  },

  addPayment(id: number, p: Omit<InvoicePayment, 'id' | 'createdBy'>, who: Who) {
    const inv = find(id);
    const next = settle({ ...inv, payments: [...inv.payments, { ...p, id: nextId(), createdBy: who.name }] });
    const left = r2(next.total - next.paidAmount - next.creditNotes.reduce((a, c) => a + c.amount, 0));
    put(next, [
      act(inv, who, 'inv', `${gbp(p.amount)} received against ${inv.invoiceNumber} by ${p.method.toLowerCase()}${p.reference ? `, ref ${p.reference}` : ''}${left <= 0.005 ? '. Paid in full' : `. ${gbp(left)} left to pay`}`),
    ]);
    return next;
  },

  removePayment(id: number, paymentId: number, who: Who) {
    const inv = find(id);
    const p = inv.payments.find((x) => x.id === paymentId);
    const next = settle({ ...inv, payments: inv.payments.filter((x) => x.id !== paymentId) });
    put(next, p ? [act(inv, who, 'inv', `Payment of ${gbp(p.amount)} against ${inv.invoiceNumber} removed`)] : []);
    return next;
  },

  markUnpaid(id: number, who: Who) {
    const inv = find(id);
    const next = settle({ ...inv, payments: [] });
    put(next, [act(inv, who, 'inv', `Payments against ${inv.invoiceNumber} removed`)]);
    return next;
  },

  raiseCreditNote(id: number, c: { creditNumber: string; reason: string; lines: CreditLine[]; net: number; vat: number }, who: Who) {
    const inv = find(id);
    if (state.invoices.some((i) => i.creditNotes.some((x) => x.creditNumber === c.creditNumber)))
      throw new Error(`Credit note ${c.creditNumber} already exists`);
    const cn: CreditNote = {
      id: nextId(),
      creditNumber: c.creditNumber,
      amount: r2(c.net + c.vat),
      net: c.net,
      vat: c.vat,
      reason: c.reason || null,
      linesJson: c.lines,
      createdBy: who.name,
      createdAt: now(),
    };
    const before = inv.total - inv.creditNotes.reduce((a, x) => a + x.amount, 0);
    const full = cn.amount >= before - 0.005;
    const next = settle({ ...inv, creditNotes: [...inv.creditNotes, cn] });
    put(next, [
      act(inv, who, 'inv', `Credit note ${cn.creditNumber} for ${gbp(cn.amount)} raised against ${inv.invoiceNumber} (${full ? 'full credit' : 'part credit'}): ${c.lines.map((l) => `${l.d} ${gbp(l.amt)}`).join(', ')}. Reason: ${c.reason}`),
    ]);
    return { creditNote: cn, full };
  },

  emailCreditNote(id: number, creditNoteId: number, email: EmailPayload, who: Who) {
    const inv = find(id);
    const cn = inv.creditNotes.find((c) => c.id === creditNoteId);
    put(inv, [mailAct(inv, who, `Credit note ${cn?.creditNumber ?? ''} emailed to ${toLine(email)}`, email)]);
  },

  /** One reminder email for one client's unpaid invoices. */
  chase(ids: number[], email: EmailPayload, who: Who) {
    const invs = ids.map(find);
    const at = now();
    const made = invs.map((inv) => ({
      ...mailAct(inv, who, `Payment reminder for ${inv.invoiceNumber} emailed to ${toLine(email)}`, email),
      id: nextId(),
      createdAt: at,
    }));
    commit({
      ...state,
      invoices: state.invoices.map((i) => (ids.includes(i.id) ? { ...i, chasedAt: at } : i)),
      acts: [...state.acts, ...made],
    });
  },
};
