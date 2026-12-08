import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateSiteDto } from './dto/create-site.dto';
import { UpdateSiteDto } from './dto/update-site.dto';

const OPEN_JOB: Prisma.JobWhereInput = {
  type: { not: 'QUOTE' },
  status: { in: ['NEW', 'ALLOCATED', 'PROGRESS', 'PARTS'] },
};

@Injectable()
export class SitesRepository {
  constructor(private readonly prisma: PrismaService) {}

  findAll(clientId?: number) {
    return this.prisma.site.findMany({
      where: clientId ? { clientId } : undefined,
      include: {
        client: { select: { id: true, name: true } },
        _count: { select: { jobs: true, assets: true } },
      },
      orderBy: { name: 'asc' },
    });
  }

  /** Per-site figures for the list and header: open jobs, soonest service and overdue assets. */
  async summaries(siteId?: number) {
    const where = siteId ? { siteId } : {};
    const [open, next, overdue] = await Promise.all([
      this.prisma.job.groupBy({ by: ['siteId'], where: { ...where, ...OPEN_JOB }, _count: true }),
      this.prisma.siteAsset.groupBy({ by: ['siteId'], where, _min: { nextServiceDue: true } }),
      this.prisma.siteAsset.groupBy({
        by: ['siteId'],
        where: { ...where, nextServiceDue: { lt: new Date() } },
        _count: true,
      }),
    ]);
    return {
      openJobs: new Map(open.map((o) => [o.siteId, o._count])),
      nextService: new Map(next.map((o) => [o.siteId, o._min.nextServiceDue])),
      overdueAssets: new Map(overdue.map((o) => [o.siteId, o._count])),
    };
  }

  findByName(clientId: number, name: string) {
    return this.prisma.site.findFirst({ where: { clientId, name: { equals: name, mode: 'insensitive' } } });
  }

  clientExists(clientId: number) {
    return this.prisma.client.count({ where: { id: clientId } });
  }

  findById(id: number) {
    return this.prisma.site.findUnique({
      where: { id },
      include: {
        client: true,
        assets: { orderBy: { name: 'asc' } },
        forms: { orderBy: { issuedAt: 'desc' } },
        jobs: {
          orderBy: { jobNumber: 'desc' },
          take: 30,
          include: {
            site: { select: { id: true, name: true } },
            assignments: { include: { engineer: true } },
          },
        },
        quotes: { take: 20, orderBy: { createdAt: 'desc' } },
      },
    });
  }

  /** Invoices raised on jobs at this site. */
  invoices(siteId: number) {
    return this.prisma.invoice.findMany({
      where: { job: { siteId } },
      take: 20,
      orderBy: { createdAt: 'desc' },
    });
  }

  create(dto: CreateSiteDto) {
    return this.prisma.site.create({
      data: dto,
      include: { client: { select: { id: true, name: true } } },
    });
  }

  update(id: number, dto: UpdateSiteDto) {
    return this.prisma.site.update({
      where: { id },
      data: dto,
      include: { client: { select: { id: true, name: true } } },
    });
  }
}
