import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class ReportsRepository {
  constructor(private readonly prisma: PrismaService) {}

  findJobs() {
    return this.prisma.job.findMany({
      select: {
        type: true,
        noTarget: true,
        targetAt: true,
        completedAt: true,
        createdAt: true,
        quoteStatus: true,
        client: { select: { id: true, name: true } },
      },
    });
  }

  findInvoices() {
    return this.prisma.invoice.findMany({
      where: { status: { notIn: ['DRAFT', 'VOID'] } },
      select: {
        status: true,
        subtotal: true,
        total: true,
        paidAmount: true,
        dueDate: true,
        sentAt: true,
        createdAt: true,
        client: { select: { id: true, name: true } },
      },
    });
  }

  findStaffVisits(from: string, to: string) {
    return this.prisma.jobVisit.findMany({
      where: { date: { gte: from, lte: to }, engineer: { isSubcontractor: false }, job: { type: { not: 'QUOTE' } } },
      select: {
        travelStartedAt: true,
        arrivedAt: true,
        leftAt: true,
        travelMins: true,
        onSiteMins: true,
        engineer: { select: { id: true, code: true, name: true, avatarColor: true } },
      },
    });
  }

  findAssets() {
    return this.prisma.siteAsset.findMany({
      select: {
        nextServiceDue: true,
        site: { select: { id: true, name: true, client: { select: { name: true } } } },
      },
    });
  }
}
