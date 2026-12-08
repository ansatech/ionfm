import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class ReportsRepository {
  constructor(private readonly prisma: PrismaService) {}

  findAllJobs() {
    return this.prisma.job.findMany({
      select: {
        id: true,
        status: true,
        type: true,
        value: true,
        noTarget: true,
        targetAt: true,
        completedAt: true,
        createdAt: true,
        client: { select: { id: true, name: true } },
        materials: { select: { qty: true, unitPrice: true } },
        purchaseOrders: { select: { total: true, status: true } },
        visits: {
          select: {
            id: true,
            date: true,
            travelMins: true,
            onSiteMins: true,
            outcome: true,
            engineer: {
              select: {
                id: true,
                code: true,
                name: true,
                avatarColor: true,
                isSubcontractor: true,
              },
            },
          },
        },
      },
    });
  }

  findAllInvoices() {
    return this.prisma.invoice.findMany({
      select: {
        status: true,
        subtotal: true,
        total: true,
        paidAmount: true,
        dueDate: true,
        createdAt: true,
        clientId: true,
        client: { select: { id: true, name: true } },
      },
    });
  }

  findAllAssets() {
    return this.prisma.siteAsset.findMany({
      select: {
        status: true,
        nextServiceDue: true,
        site: {
          select: {
            id: true,
            name: true,
            client: { select: { name: true } },
          },
        },
      },
    });
  }

  findAllQuotes() {
    return this.prisma.quote.findMany({
      select: {
        id: true,
        status: true,
        total: true,
        createdAt: true,
      },
    });
  }
}
