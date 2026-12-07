import { Injectable } from '@nestjs/common';
import { JobStatus } from '@prisma/client';
import { DashboardRepository } from './dashboard.repository';

const OPEN_STATUSES: JobStatus[] = ['NEW', 'ALLOCATED', 'PROGRESS', 'PARTS'];
type Period = 'day' | 'week' | 'month';

function normPeriod(p?: string): Period {
  if (p === 'day' || p === 'month') return p;
  return 'week';
}

function buildBuckets(period: Period, now: Date) {
  const buckets: { label: string; start: Date; end: Date }[] = [];
  if (period === 'day') {
    for (let i = 6; i >= 0; i--) {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const end = new Date(start.getTime() + 86400000);
      buckets.push({
        label: start.toLocaleDateString('en-GB', { weekday: 'short' }),
        start,
        end,
      });
    }
  } else if (period === 'week') {
    const day = now.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diff);
    for (let i = 7; i >= 0; i--) {
      const start = new Date(monday.getTime() - i * 7 * 86400000);
      const end = new Date(start.getTime() + 7 * 86400000);
      buckets.push({
        label: start.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }),
        start,
        end,
      });
    }
  } else {
    for (let i = 5; i >= 0; i--) {
      const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
      buckets.push({
        label: start.toLocaleDateString('en-GB', { month: 'short' }),
        start,
        end,
      });
    }
  }
  return buckets;
}

@Injectable()
export class DashboardService {
  constructor(private readonly repo: DashboardRepository) {}

  async summary(jobsPeriodRaw?: string, accPeriodRaw?: string) {
    const now = new Date();
    const jobsPeriod = normPeriod(jobsPeriodRaw);
    const accPeriod = normPeriod(accPeriodRaw);

    const [
      jobs,
      recentActivities,
      invoices,
      quotes,
      assets,
      pos,
      supplierInvoices,
      finishedVisits,
      pings,
    ] = await Promise.all([
      this.repo.findAllNonQuoteJobs(),
      this.repo.findRecentActivities(10),
      this.repo.findAllInvoices(),
      this.repo.findAllQuotes(),
      this.repo.findAllSiteAssets(),
      this.repo.findAllPurchaseOrders(),
      this.repo.findAllSupplierInvoices(),
      this.repo.findFinishedVisits(),
      this.repo.findLatestPings(),
    ]);

    const openJobs = jobs.filter((j) => OPEN_STATUSES.includes(j.status));
    const overdueJobs = openJobs.filter((j) => !j.noTarget && j.targetAt && j.targetAt < now);
    const awaitingPoJobs = openJobs.filter(
      (j) => j.awaitingPo || j.subStatus === 'Awaiting purchase order',
    );
    const ramsNeededJobs = openJobs.filter((j) => j.ramsRequired && !j.ramsSent);
    const unassignedCount = openJobs.filter((j) => j.assignments.length === 0).length;
    const totalOpenValue = openJobs.reduce((acc, j) => acc + (j.value || 0), 0);

    const byStatus = Object.values(JobStatus).reduce<Record<string, number>>((acc, st) => {
      acc[st] = jobs.filter((j) => j.status === st).length;
      return acc;
    }, {});

    const urgentJobs = openJobs
      .filter((j) => (!j.noTarget && j.targetAt && j.targetAt < now) || j.priority <= 2)
      .slice(0, 8);

    // Jobs period series
    const jobBucketsDef = buildBuckets(jobsPeriod, now);
    const jobsBuckets = jobBucketsDef.map((b) => ({
      label: b.label,
      count: jobs.filter((j) => j.createdAt >= b.start && j.createdAt < b.end).length,
    }));
    const currentJobBucket = jobsBuckets[jobsBuckets.length - 1]?.count ?? 0;
    const prevJobBucket = jobsBuckets[jobsBuckets.length - 2]?.count ?? 0;
    const jobsDeltaPct =
      prevJobBucket > 0 ? Math.round(((currentJobBucket - prevJobBucket) / prevJobBucket) * 100) : 0;

    // Accounts period series
    const accBucketsDef = buildBuckets(accPeriod, now);
    const accountsBuckets = accBucketsDef.map((b) => ({
      label: b.label,
      net: Number(
        invoices
          .filter((inv) => inv.createdAt >= b.start && inv.createdAt < b.end)
          .reduce((s, inv) => s + (inv.subtotal || 0), 0)
          .toFixed(2),
      ),
    }));
    const currentNet = accountsBuckets[accountsBuckets.length - 1]?.net ?? 0;
    const prevNet = accountsBuckets[accountsBuckets.length - 2]?.net ?? 0;
    const accDeltaPct = prevNet > 0 ? Math.round(((currentNet - prevNet) / prevNet) * 100) : 0;

    // Queues
    const unreviewedVisitsCount = finishedVisits.filter((v) => !v.reportReviewed).length;
    const visitJobIds = new Set(finishedVisits.map((v) => v.jobId));
    const visitlessPendingReports = jobs.filter(
      (j) =>
        ['COMPLETED', 'REQINV', 'INVOICED'].includes(j.status) &&
        j.reportStatus === 'PENDING' &&
        !visitJobIds.has(j.id),
    ).length;

    const readyToInvoiceJobs = jobs.filter(
      (j) => (j.status === 'COMPLETED' || j.status === 'REQINV') && j.invoices.length === 0,
    );
    const unpaidInvoices = invoices.filter((i) => ['SENT', 'PARTIAL', 'OVERDUE'].includes(i.status));
    const overdueInvoices = unpaidInvoices.filter((i) => i.dueDate && i.dueDate < now);

    const draftQuotes = quotes.filter((q) => q.status === 'DRAFT');
    const awaitingQuotes = quotes.filter((q) => q.status === 'SENT');

    const latestByEng = new Map<number, (typeof pings)[number]>();
    for (const p of pings) {
      if (p.engineerId && !latestByEng.has(p.engineerId)) {
        latestByEng.set(p.engineerId, p);
      }
    }

    return {
      kpis: {
        openCount: openJobs.length,
        overdueCount: overdueJobs.length,
        awaitingPoCount: awaitingPoJobs.length,
        ramsNeededCount: ramsNeededJobs.length,
        unassignedCount,
        totalOpenValue,
      },
      byStatus,
      urgentJobs,
      recentActivities,
      rev15: {
        jobsChart: {
          period: jobsPeriod,
          currentTotal: currentJobBucket,
          previousTotal: prevJobBucket,
          deltaPct: jobsDeltaPct,
          buckets: jobsBuckets,
        },
        accountsChart: {
          period: accPeriod,
          currentNet,
          previousNet: prevNet,
          deltaPct: accDeltaPct,
          buckets: accountsBuckets,
        },
        queues: {
          jobsOverdue: overdueJobs.length,
          ramsOutstanding: ramsNeededJobs.length,
          reportsToReview: unreviewedVisitsCount + visitlessPendingReports,
          readyToInvoice: {
            count: readyToInvoiceJobs.length,
            sum: readyToInvoiceJobs.reduce((s, j) => s + (j.value || 0), 0),
          },
          invoicesOutstanding: {
            count: unpaidInvoices.length,
            sum: unpaidInvoices.reduce((s, i) => s + Math.max(0, (i.total || 0) - (i.paidAmount || 0)), 0),
          },
          invoicesOverdue: {
            count: overdueInvoices.length,
            sum: overdueInvoices.reduce((s, i) => s + Math.max(0, (i.total || 0) - (i.paidAmount || 0)), 0),
          },
          waitingClientPo: {
            count: awaitingPoJobs.length,
            sum: awaitingPoJobs.reduce((s, j) => s + (j.value || 0), 0),
          },
          draftQuotes: {
            count: draftQuotes.length,
            sum: draftQuotes.reduce((s, q) => s + (q.total || 0), 0),
          },
          quotesAwaiting: {
            count: awaitingQuotes.length,
            sum: awaitingQuotes.reduce((s, q) => s + (q.total || 0), 0),
          },
          ppmsAutoLogged: openJobs.filter((j) => j.autoLogged).length,
          assetsOverdue: assets.filter(
            (a) => a.status === 'OVERDUE' || (a.nextServiceDue && a.nextServiceDue < now),
          ).length,
          posToReceive: pos.filter((p) => ['RAISED', 'APPROVED', 'ORDERED', 'PARTIAL'].includes(p.status)).length,
          posInQuery: pos.filter((p) => p.status === 'IN_QUERY').length,
          supplierInvoicesToApprove: supplierInvoices.filter((si) => si.status === 'To check').length,
        },
        vanPings: Array.from(latestByEng.values()).slice(0, 8),
      },
    };
  }
}
