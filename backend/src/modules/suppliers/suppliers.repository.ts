import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class SuppliersRepository {
  constructor(private readonly prisma: PrismaService) {}

  findAll(q?: string) {
    return this.prisma.supplier.findMany({
      where: q?.trim()
        ? {
            OR: [
              { name: { contains: q.trim(), mode: 'insensitive' } },
              { category: { contains: q.trim(), mode: 'insensitive' } },
              { contactName: { contains: q.trim(), mode: 'insensitive' } },
            ],
          }
        : undefined,
      orderBy: { name: 'asc' },
    });
  }

  findById(id: number) {
    return this.prisma.supplier.findUnique({ where: { id } });
  }

  create(data: Prisma.SupplierCreateInput) {
    return this.prisma.supplier.create({ data });
  }

  update(id: number, data: Prisma.SupplierUpdateInput) {
    return this.prisma.supplier.update({ where: { id }, data });
  }

  delete(id: number) {
    return this.prisma.supplier.delete({ where: { id } });
  }
}
