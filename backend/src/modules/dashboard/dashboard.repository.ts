import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class DashboardRepository {
  constructor(private readonly prisma: PrismaService) {}

  findAllNonQuoteJobs() {
    return this.prisma.job.findMany({
      where: { type: { not: 'QUOTE' } },
      include: {
        client: { select: { id: true, name: true } },
        site: { select: { id: true, name: true, postcode: true } },
        assignments: { include: { engineer: true } },
        invoices: { select: { id: true } },
      },
      orderBy: { targetAt: 'asc' },
    });
  }

  findRecentActivities(take = 10) {
    return this.prisma.jobActivity.findMany({
      take,
      orderBy: { createdAt: 'desc' },
      include: { job: { select: { id: true, jobNumber: true, name: true } } },
    });
  }

  findAllInvoices() {
    return this.prisma.invoice.findMany({
      select: {
        id: true,
        status: true,
        subtotal: true,
        total: true,
        paidAmount: true,
        dueDate: true,
        createdAt: true,
      },
    });
  }

  findAllQuotes() {
    return this.prisma.quote.findMany({
      select: { id: true, status: true, total: true },
    });
  }

  findAllSiteAssets() {
    return this.prisma.siteAsset.findMany({
      select: { id: true, status: true, nextServiceDue: true },
    });
  }

  findAllPurchaseOrders() {
    return this.prisma.purchaseOrder.findMany({
      select: { id: true, status: true },
    });
  }

  findAllSupplierInvoices() {
    return this.prisma.supplierInvoice.findMany({
      select: { id: true, status: true },
    });
  }

  findFinishedVisits() {
    return this.prisma.jobVisit.findMany({
      where: {
        outcome: { notIn: ['Booked', 'Travelling', 'On site'] },
      },
      select: { id: true, jobId: true, reportReviewed: true },
    });
  }

  findLatestPings() {
    return this.prisma.locationPing.findMany({
      take: 40,
      orderBy: { createdAt: 'desc' },
      include: {
        engineer: { select: { id: true, code: true, name: true, avatarColor: true, vanReg: true } },
        user: { select: { id: true, name: true } },
      },
    });
  }
}
