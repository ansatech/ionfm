import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class StockRepository {
  constructor(private readonly prisma: PrismaService) {}

  findAll(q?: string, engineerId?: number) {
    const where: Prisma.StockItemWhereInput = {};
    if (engineerId !== undefined && !Number.isNaN(engineerId)) {
      where.engineerId = engineerId;
    }
    if (q?.trim()) {
      where.OR = [
        { sku: { contains: q.trim(), mode: 'insensitive' } },
        { name: { contains: q.trim(), mode: 'insensitive' } },
        { category: { contains: q.trim(), mode: 'insensitive' } },
        { location: { contains: q.trim(), mode: 'insensitive' } },
      ];
    }
    return this.prisma.stockItem.findMany({
      where: Object.keys(where).length ? where : undefined,
      include: {
        engineer: { select: { id: true, code: true, name: true } },
        movements: { orderBy: { createdAt: 'desc' }, take: 5 },
      },
      orderBy: { name: 'asc' },
    });
  }

  findById(id: number) {
    return this.prisma.stockItem.findUnique({ where: { id } });
  }

  create(data: Prisma.StockItemCreateInput) {
    return this.prisma.stockItem.create({ data });
  }

  update(id: number, data: Prisma.StockItemUpdateInput) {
    return this.prisma.stockItem.update({ where: { id }, data });
  }

  async adjust(id: number, nextQty: number, delta: number, reason: string, actorName: string, engineerId: number | null = null) {
    const [item] = await this.prisma.$transaction([
      this.prisma.stockItem.update({
        where: { id },
        data: { qty: nextQty },
        include: { movements: { orderBy: { createdAt: 'desc' }, take: 5 } },
      }),
      this.prisma.stockMovement.create({
        data: { stockItemId: id, delta, reason, actorName, engineerId },
      }),
    ]);
    return item;
  }
}
