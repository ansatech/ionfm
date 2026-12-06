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
        targetAt: true,
        completedAt: true,
        materials: { select: { qty: true, unitPrice: true } },
        purchaseOrders: { select: { total: true, status: true } },
      },
    });
  }

  findAllInvoices() {
    return this.prisma.invoice.findMany({
      select: { status: true, total: true },
    });
  }

  findAllAssets() {
    return this.prisma.siteAsset.findMany({
      select: { status: true },
    });
  }
}
