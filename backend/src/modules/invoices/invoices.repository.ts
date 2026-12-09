import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

/** Lines in the order they were written, credit notes and payments oldest first. */
export const INVOICE_PARTS = {
  lines: { orderBy: { id: 'asc' } },
  creditNotes: { orderBy: { createdAt: 'asc' } },
  payments: { orderBy: [{ paidOn: 'asc' }, { id: 'asc' }] },
} satisfies Prisma.InvoiceInclude;

@Injectable()
export class InvoicesRepository {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.invoice.findMany({
      include: {
        ...INVOICE_PARTS,
        client: { select: { id: true, name: true, paymentTermsDays: true, invoiceEmail: true } },
        job: {
          select: {
            id: true,
            jobNumber: true,
            name: true,
            type: true,
            orderRef: true,
            status: true,
            subStatus: true,
            site: { select: { id: true, name: true, address: true, postcode: true } },
            costLines: { orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  findById(id: number) {
    return this.prisma.invoice.findUnique({ where: { id }, include: INVOICE_PARTS });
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
      include: INVOICE_PARTS,
    });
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

  create(data: Prisma.InvoiceCreateInput) {
    return this.prisma.invoice.create({ data, include: INVOICE_PARTS });
  }

  findJobForInvoicing(jobId: number) {
    return this.prisma.job.findUnique({
      where: { id: jobId },
      include: { client: true, costLines: { orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] } },
    });
  }

  listCreditNotes() {
    return this.prisma.creditNote.findMany({
      include: {
        invoice: {
          select: { id: true, invoiceNumber: true, total: true, client: { select: { id: true, name: true } } },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}
