import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class AssetsRepository {
  constructor(private readonly prisma: PrismaService) {}

  findAll(status?: string, q?: string) {
    const where: Prisma.SiteAssetWhereInput = {};
    if (status && status !== 'ALL') where.status = status;
    if (q?.trim()) {
      const s = q.trim();
      where.OR = [
        { assetTag: { contains: s, mode: 'insensitive' } },
        { name: { contains: s, mode: 'insensitive' } },
        { category: { contains: s, mode: 'insensitive' } },
        { site: { name: { contains: s, mode: 'insensitive' } } },
      ];
    }
    return this.prisma.siteAsset.findMany({
      where,
      include: {
        site: {
          select: {
            id: true,
            name: true,
            clientId: true,
            client: { select: { id: true, name: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  findById(id: number) {
    return this.prisma.siteAsset.findUnique({
      where: { id },
      include: {
        site: {
          include: { client: true },
        },
        jobAssets: {
          include: {
            job: true,
            assignedEngineer: true,
          },
          orderBy: { id: 'desc' },
        },
      },
    });
  }

  create(data: Prisma.SiteAssetCreateInput) {
    return this.prisma.siteAsset.create({
      data,
      include: {
        site: { select: { id: true, name: true, clientId: true, client: { select: { id: true, name: true } } } },
      },
    });
  }

  update(id: number, data: Prisma.SiteAssetUpdateInput) {
    return this.prisma.siteAsset.update({
      where: { id },
      data,
      include: {
        site: { select: { id: true, name: true, clientId: true, client: { select: { id: true, name: true } } } },
      },
    });
  }

  delete(id: number) {
    return this.prisma.siteAsset.delete({ where: { id } });
  }

  async getMaxJobNumber(): Promise<number> {
    const agg = await this.prisma.job.aggregate({ _max: { jobNumber: true } });
    return agg._max.jobNumber || 4100;
  }

  createPpmJob(data: Prisma.JobCreateInput) {
    return this.prisma.job.create({ data });
  }
}
