import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class FormsRepository {
  constructor(private readonly prisma: PrismaService) {}

  findAll(q?: string) {
    return this.prisma.complianceForm.findMany({
      where: q?.trim()
        ? {
            OR: [
              { certNumber: { contains: q.trim(), mode: 'insensitive' } },
              { formType: { contains: q.trim(), mode: 'insensitive' } },
              { engineer: { contains: q.trim(), mode: 'insensitive' } },
              { site: { name: { contains: q.trim(), mode: 'insensitive' } } },
            ],
          }
        : undefined,
      include: {
        site: { select: { id: true, name: true, client: { select: { name: true } } } },
        job: { select: { id: true, jobNumber: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  count() {
    return this.prisma.complianceForm.count();
  }

  create(data: Prisma.ComplianceFormCreateInput) {
    return this.prisma.complianceForm.create({
      data,
      include: {
        site: { select: { id: true, name: true, client: { select: { name: true } } } },
        job: { select: { id: true, jobNumber: true, name: true } },
      },
    });
  }

  update(id: number, data: Prisma.ComplianceFormUpdateInput) {
    return this.prisma.complianceForm.update({
      where: { id },
      data,
      include: {
        site: { select: { id: true, name: true, client: { select: { name: true } } } },
        job: { select: { id: true, jobNumber: true, name: true } },
      },
    });
  }

  delete(id: number) {
    return this.prisma.complianceForm.delete({ where: { id } });
  }
}
