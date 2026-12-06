import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class StockRepository {
  constructor(private readonly prisma: PrismaService) {}

  findAll(q?: string) {
    return this.prisma.stockItem.findMany({
      where: q?.trim()
        ? {
            OR: [
              { sku: { contains: q.trim(), mode: 'insensitive' } },
              { name: { contains: q.trim(), mode: 'insensitive' } },
              { category: { contains: q.trim(), mode: 'insensitive' } },
              { location: { contains: q.trim(), mode: 'insensitive' } },
            ],
          }
        : undefined,
      include: { movements: { orderBy: { createdAt: 'desc' }, take: 5 } },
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

  async adjust(id: number, nextQty: number, delta: number, reason: string, actorName: string) {
    const [item] = await this.prisma.$transaction([
      this.prisma.stockItem.update({
        where: { id },
        data: { qty: nextQty },
        include: { movements: { orderBy: { createdAt: 'desc' }, take: 5 } },
      }),
      this.prisma.stockMovement.create({
        data: { stockItemId: id, delta, reason, actorName },
      }),
    ]);
    return item;
  }
}
