import { Injectable } from '@nestjs/common';
import { AuthUser } from '../../common/types/auth-user.type';
import { DashboardRepository } from './dashboard.repository';

const OPEN = ['NEW', 'ALLOCATED', 'PROGRESS', 'PARTS'];
const OPEN_POS = ['RAISED', 'SENT', 'APPROVED', 'ORDERED', 'PARTIAL'];
const UNPAID = ['SENT', 'PARTIAL', 'OVERDUE'];
const DAY = 86_400_000;
/** Six months of daily figures covers the longest chart (6 months). */
const SERIES_DAYS = 200;

/** YYYY-MM-DD in UK time. */
const ukDay = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
const r2 = (n: number) => Math.round(n * 100) / 100;

type Line = { qty: number; unitSell: number; vatCode: string; billable: boolean };

/** A job's invoice value with VAT (the prototype's ivRows tot): priced lines, or the job value plus 20%. */
function jobGross(lines: Line[], value: number) {
  const billed = lines.filter((l) => l.billable);
  const net = billed.reduce((a, l) => a + l.qty * l.unitSell, 0);
  if (!net) return value * 1.2;
  const vat = billed.reduce((a, l) => a + (l.vatCode === 'std' ? l.qty * l.unitSell * 0.2 : 0), 0);
  return net + vat;
}

/**
 * The dashboard (the prototype's final renderDash). Money is for directors and office only, so
 * engineers get counts and no values.
 */
@Injectable()
export class DashboardService {
  constructor(private readonly repo: DashboardRepository) {}

  async summary(user?: AuthUser) {
    const money = user?.role === 'DIRECTOR' || user?.role === 'OFFICE';
    const now = new Date();
    const from = ukDay(new Date(+now - SERIES_DAYS * DAY));
    const [jobs, invoices, assetsOverdue, pos, siToCheck, visits] = await Promise.all([
      this.repo.findJobs(),
      this.repo.findInvoices(),
      this.repo.findAssetsOverdue(now),
      this.repo.findPurchaseOrders(),
      this.repo.countSupplierInvoicesToCheck(),
      this.repo.findRecentVisits(ukDay(new Date(+now - 21 * DAY))),
    ]);

    const J = jobs.filter((j) => j.type !== 'QUOTE');
    const Q = jobs.filter((j) => j.type === 'QUOTE');
    const open = (j: (typeof jobs)[number]) => OPEN.includes(j.status);

    // Charts: jobs logged and invoices sent, per UK day.
    const jobsByDay: Record<string, number> = {};
    for (const j of J) {
      const d = ukDay(j.createdAt);
      if (d >= from) jobsByDay[d] = (jobsByDay[d] ?? 0) + 1;
    }
    const invoicedByDay: Record<string, number> = {};
    for (const i of invoices) {
      if (i.status === 'DRAFT' || i.status === 'VOID') continue;
      const d = ukDay(i.sentAt ?? i.createdAt);
      if (d >= from) invoicedByDay[d] = r2((invoicedByDay[d] ?? 0) + (i.subtotal || 0));
    }

    // Jobs card.
    const jobsOverdue = J.filter((j) => open(j) && !j.noTarget && j.targetAt && j.targetAt < now).length;
    const ramsOutstanding = J.filter((j) => open(j) && j.ramsRequired && !j.ramsSent).length;
    const ppmsAutoLogged = J.filter((j) => open(j) && j.autoLogged && +now - +j.createdAt <= 7 * DAY).length;

    // Job reports to check: staff visits that have happened in the last 21 days, one per job and day,
    // not yet reviewed or sent (the prototype's repQueue).
    const groups = new Map<string, boolean>();
    for (const v of visits) {
      if (['INVOICED', 'ARCHIVED'].includes(v.job.status)) continue;
      if (v.job.type === 'QUOTE' && ['archived', 'declined'].includes(v.job.quoteStatus ?? '')) continue;
      if (['Booked', 'Travelling', 'On site'].includes(v.outcome) || !v.arrivedAt) continue;
      const k = v.jobId + '|' + v.date;
      const done = v.reportReviewed || !!v.reportSentAt;
      groups.set(k, (groups.get(k) ?? true) && done);
    }
    const reportsToReview = [...groups.values()].filter((done) => !done).length;

    // Accounts card: jobs to invoice ('raise'), on hold for a client PO ('hold'), invoices unpaid.
    const toInvoice = J.filter(
      (j) => j.status === 'REQINV' && !j.invoices.some((i) => !['DRAFT', 'VOID'].includes(i.status)),
    );
    const raise = toInvoice.filter((j) => !j.subStatus);
    const hold = toInvoice.filter((j) => !!j.subStatus);
    const owed = (i: (typeof invoices)[number]) => Math.max(0, (i.total || 0) - (i.paidAmount || 0));
    const out = invoices.filter((i) => UNPAID.includes(i.status));
    const od = out.filter((i) => i.status === 'OVERDUE' || (i.dueDate && i.dueDate < now));

    // Quotes.
    const qSent = Q.filter((q) => q.quoteStatus === 'sent');
    const qValue = (q: (typeof jobs)[number]) => {
      const net = q.costLines.filter((l) => l.billable).reduce((a, l) => a + l.qty * l.unitSell, 0);
      return net || q.value || 0;
    };

    // Purchase orders.
    const poNet = (p: (typeof pos)[number]) =>
      p.lines.length ? p.lines.reduce((a, l) => a + l.qty * l.unitCost, 0) : p.total || 0;
    const poOpen = pos.filter((p) => OPEN_POS.includes(p.status));

    const val = (n: number) => (money ? r2(n) : null);
    return {
      money,
      series: { from, jobsByDay, invoicedByDay: money ? invoicedByDay : null },
      tiles: {
        jobsOverdue,
        ramsOutstanding,
        reportsToReview,
        readyToInvoice: { n: raise.length, value: val(raise.reduce((a, j) => a + jobGross(j.costLines, j.value), 0)) },
        outstanding: { n: out.length, value: val(out.reduce((a, i) => a + owed(i), 0)) },
        overdue: { n: od.length, value: val(od.reduce((a, i) => a + owed(i), 0)) },
        waitingForPo: hold.length,
        draftQuotes: Q.filter((q) => (q.quoteStatus || 'draft') === 'draft').length,
        awaitingApproval: { n: qSent.length, value: val(qSent.reduce((a, q) => a + qValue(q), 0)) },
        ppmsAutoLogged,
        assetsOverdue,
        posToReceive: { n: poOpen.length, value: val(poOpen.reduce((a, p) => a + poNet(p), 0)) },
        posInQuery: pos.filter((p) => p.inQuery && p.status !== 'CANCELLED').length,
        supplierInvoicesToApprove: siToCheck,
      },
    };
  }
}
