import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class PurchaseOrdersRepository {
  constructor(private readonly prisma: PrismaService) {}

  findAll(filters: { status?: string; q?: string; jobId?: number }) {
    const where: Prisma.PurchaseOrderWhereInput = {};
    if (filters.status && filters.status !== 'ALL') {
      where.status = filters.status;
    }
    if (filters.jobId) {
      where.jobId = filters.jobId;
    }
    if (filters.q) {
      const q = filters.q.trim();
      where.OR = [
        { poNumber: { contains: q, mode: 'insensitive' } },
        { supplier: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } },
        { raisedBy: { contains: q, mode: 'insensitive' } },
      ];
    }

    return this.prisma.purchaseOrder.findMany({
      where,
      include: {
        job: {
          select: {
            id: true,
            jobNumber: true,
            name: true,
            client: { select: { name: true } },
            site: { select: { name: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  findById(id: number) {
    return this.prisma.purchaseOrder.findUnique({
      where: { id },
      include: {
        job: {
          select: {
            id: true,
            jobNumber: true,
            name: true,
            client: { select: { name: true } },
            site: { select: { name: true } },
          },
        },
      },
    });
  }

  update(id: number, data: Prisma.PurchaseOrderUpdateInput) {
    return this.prisma.purchaseOrder.update({
      where: { id },
      data,
      include: {
        job: {
          select: {
            id: true,
            jobNumber: true,
            name: true,
            client: { select: { name: true } },
            site: { select: { name: true } },
          },
        },
      },
    });
  }

  delete(id: number) {
    return this.prisma.purchaseOrder.delete({ where: { id } });
  }
}
