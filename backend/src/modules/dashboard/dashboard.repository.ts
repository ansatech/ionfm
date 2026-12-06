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
}
