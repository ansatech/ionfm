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
        client: { select: { id: true, name: true, paymentTermsDays: true, invoiceEmail: true } },
        job: {
          select: {
            id: true,
            jobNumber: true,
            name: true,
            type: true,
            orderRef: true,
            site: { select: { id: true, name: true, postcode: true } },
          },
        },
        lines: true,
        creditNotes: { orderBy: { createdAt: 'desc' } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  findById(id: number) {
    return this.prisma.invoice.findUnique({
      where: { id },
      include: {
        client: true,
        job: true,
        lines: true,
        creditNotes: { orderBy: { createdAt: 'desc' } },
      },
    });
  }

  count() {
    return this.prisma.invoice.count();
  }

  /** Jobs waiting on Requires invoice with no invoice started (void and credited ones don't count). */
  countJobsToInvoice() {
    return this.prisma.job.count({
      where: {
        status: 'REQINV',
        type: { not: 'QUOTE' },
        invoices: { none: { status: { notIn: ['VOID', 'CREDITED'] } } },
      },
    });
  }

  stampChased(id: number, jobId: number | null, actorName: string, message: string) {
    return this.prisma.$transaction(async (tx) => {
      const inv = await tx.invoice.update({ where: { id }, data: { chasedAt: new Date() } });
      if (jobId) await tx.jobActivity.create({ data: { jobId, actorName, kind: 'invoice', message } });
      return inv;
    });
  }

  /** ION2401, ION2402, … skipping numbers already used (a count alone repeats after a delete). */
  async nextInvoiceNumber(): Promise<string> {
    let n = 2400 + (await this.prisma.invoice.count()) + 1;
    while (await this.prisma.invoice.findUnique({ where: { invoiceNumber: `ION${n}` }, select: { id: true } })) n++;
    return `ION${n}`;
  }

  findOpenInvoiceForJob(jobId: number) {
    return this.prisma.invoice.findFirst({
      where: { jobId, status: { notIn: ['VOID', 'CREDITED'] } },
      select: { id: true, invoiceNumber: true },
    });
  }

  addJobActivity(jobId: number, actorName: string, message: string) {
    return this.prisma.jobActivity.create({ data: { jobId, actorName, kind: 'invoice', message } });
  }

  create(data: Prisma.InvoiceCreateInput) {
    return this.prisma.invoice.create({
      data,
      include: {
        client: { select: { id: true, name: true, paymentTermsDays: true } },
        job: { select: { id: true, jobNumber: true, name: true } },
        lines: true,
        creditNotes: true,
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
        creditNotes: { orderBy: { createdAt: 'desc' } },
      },
    });
  }

  findJobForInvoicing(jobId: number) {
    return this.prisma.job.findUnique({
      where: { id: jobId },
      include: {
        client: true,
        materials: true,
        costLines: { orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] },
      },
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
            message: `Invoice ${invoiceNumber} marked as sent`,
          },
        },
      },
    });
  }

  bulkStampChased(invoiceIds: number[]) {
    return this.prisma.invoice.updateMany({
      where: { id: { in: invoiceIds } },
      data: { chasedAt: new Date() },
    });
  }

  listCreditNotes() {
    return this.prisma.creditNote.findMany({
      include: {
        invoice: {
          select: {
            id: true,
            invoiceNumber: true,
            total: true,
            client: { select: { id: true, name: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  countCreditNotes() {
    return this.prisma.creditNote.count();
  }

  createCreditNote(data: Prisma.CreditNoteUncheckedCreateInput) {
    return this.prisma.creditNote.create({ data });
  }
}
