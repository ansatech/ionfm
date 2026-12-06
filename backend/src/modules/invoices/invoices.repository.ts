import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class InvoicesRepository {
  constructor(private readonly prisma: PrismaService) {}

  findAll(status?: string, q?: string) {
    const where: Prisma.InvoiceWhereInput = {};
    if (status && status !== 'ALL') where.status = status;
    if (q?.trim()) {
      const s = q.trim();
      where.OR = [
        { invoiceNumber: { contains: s, mode: 'insensitive' } },
        { client: { name: { contains: s, mode: 'insensitive' } } },
      ];
    }
    return this.prisma.invoice.findMany({
      where,
      include: {
        client: { select: { id: true, name: true, paymentTermsDays: true } },
        job: { select: { id: true, jobNumber: true, name: true } },
        lines: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  findById(id: number) {
    return this.prisma.invoice.findUnique({
      where: { id },
      include: { client: true, job: true, lines: true },
    });
  }

  count() {
    return this.prisma.invoice.count();
  }

  create(data: Prisma.InvoiceCreateInput) {
    return this.prisma.invoice.create({
      data,
      include: {
        client: { select: { id: true, name: true, paymentTermsDays: true } },
        job: { select: { id: true, jobNumber: true, name: true } },
        lines: true,
      },
    });
  }

  update(id: number, data: Prisma.InvoiceUpdateInput) {
    return this.prisma.invoice.update({
      where: { id },
      data,
      include: {
        client: { select: { id: true, name: true, paymentTermsDays: true } },
        job: { select: { id: true, jobNumber: true, name: true } },
        lines: true,
      },
    });
  }

  findJobForInvoicing(jobId: number) {
    return this.prisma.job.findUnique({
      where: { id: jobId },
      include: { client: true, materials: true },
    });
  }

  markJobInvoiced(jobId: number, invoiceNumber: string, actorName: string) {
    return this.prisma.job.update({
      where: { id: jobId },
      data: {
        status: 'INVOICED',
        invoiceNumber,
        activities: {
          create: {
            actorName,
            kind: 'invoice',
            message: `Invoice ${invoiceNumber} raised`,
          },
        },
      },
    });
  }
}
