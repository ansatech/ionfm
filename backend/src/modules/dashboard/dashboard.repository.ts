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

  findPurchaseOrders() {
    return this.prisma.purchaseOrder.findMany({
      select: { status: true, total: true, lines: { select: { qty: true, unitCost: true } } },
    });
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
