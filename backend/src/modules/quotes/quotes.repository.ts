import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class QuotesRepository {
  constructor(private readonly prisma: PrismaService) {}

  findAll(status?: string, q?: string) {
    const where: Prisma.QuoteWhereInput = {};
    if (status && status !== 'ALL') where.status = status;
    if (q?.trim()) {
      const s = q.trim();
      where.OR = [
        { quoteNumber: { contains: s, mode: 'insensitive' } },
        { title: { contains: s, mode: 'insensitive' } },
        { client: { name: { contains: s, mode: 'insensitive' } } },
      ];
    }
    return this.prisma.quote.findMany({
      where,
      include: {
        client: { select: { id: true, name: true } },
        site: { select: { id: true, name: true } },
        lines: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  findById(id: number) {
    return this.prisma.quote.findUnique({
      where: { id },
      include: {
        client: true,
        site: true,
        lines: true,
      },
    });
  }

  count() {
    return this.prisma.quote.count();
  }

  create(data: Prisma.QuoteCreateInput) {
    return this.prisma.quote.create({
      data,
      include: {
        client: { select: { id: true, name: true } },
        site: { select: { id: true, name: true } },
        lines: true,
      },
    });
  }

  update(id: number, data: Prisma.QuoteUpdateInput) {
    return this.prisma.quote.update({
      where: { id },
      data,
      include: {
        client: { select: { id: true, name: true } },
        site: { select: { id: true, name: true } },
        lines: true,
      },
    });
  }

  async getMaxJobNumber(): Promise<number> {
    const agg = await this.prisma.job.aggregate({ _max: { jobNumber: true } });
    return agg._max.jobNumber || 4100;
  }

  createJobFromQuote(data: Prisma.JobCreateInput) {
    return this.prisma.job.create({ data });
  }
}
