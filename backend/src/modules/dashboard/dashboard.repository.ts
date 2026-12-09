import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class DashboardRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Every job (quotes included) with what the tiles need. */
  findJobs() {
    return this.prisma.job.findMany({
      select: {
        id: true,
        type: true,
        status: true,
        subStatus: true,
        value: true,
        noTarget: true,
        targetAt: true,
        ramsRequired: true,
        ramsSent: true,
        autoLogged: true,
        createdAt: true,
        quoteStatus: true,
        costLines: { select: { qty: true, unitSell: true, vatCode: true, billable: true } },
        invoices: { select: { status: true } },
      },
    });
  }

  findInvoices() {
    return this.prisma.invoice.findMany({
      select: {
        status: true,
        subtotal: true,
        total: true,
        paidAmount: true,
        dueDate: true,
        sentAt: true,
        createdAt: true,
      },
    });
  }

  findAssetsOverdue(now: Date) {
    return this.prisma.siteAsset.count({ where: { nextServiceDue: { lt: now } } });
  }

  /** Job POs and POs not for a job, in one shape. A query is open while queryReason (or dataJson.query) is set. */
  async findPurchaseOrders() {
    const [jobPos, genPos] = await Promise.all([
      this.prisma.purchaseOrder.findMany({
        select: { status: true, total: true, queryReason: true, lines: { select: { qty: true, unitCost: true } } },
      }),
      this.prisma.generalPurchaseOrder.findMany({ select: { status: true, total: true, dataJson: true } }),
    ]);
    const obj = (v: unknown) => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
    return [
      ...jobPos.map(({ queryReason, ...p }) => ({ ...p, inQuery: p.status === 'IN_QUERY' || !!queryReason })),
      ...genPos.map((g) => {
        const data = obj(g.dataJson);
        const items = Array.isArray(data.items) ? (data.items as { qty?: number; cost?: number }[]) : [];
        return {
          status: g.status,
          total: g.total,
          lines: items.map((i) => ({ qty: Number(i.qty) || 0, unitCost: Number(i.cost) || 0 })),
          inQuery: !!data.query,
        };
      }),
    ];
  }

  countSupplierInvoicesToCheck() {
    return this.prisma.supplierInvoice.count({ where: { status: 'To check' } });
  }

  /** Staff visits in the last three weeks, for job reports waiting to be checked. */
  findRecentVisits(since: string) {
    return this.prisma.jobVisit.findMany({
      where: { date: { gte: since }, engineer: { isSubcontractor: false } },
      select: {
        jobId: true,
        date: true,
        outcome: true,
        arrivedAt: true,
        reportReviewed: true,
        reportSentAt: true,
        job: { select: { status: true, type: true, quoteStatus: true } },
      },
    });
  }
}
