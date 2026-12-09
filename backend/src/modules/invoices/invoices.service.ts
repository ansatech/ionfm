import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { CreateFromJobDto, CreateInvoiceDto } from './dto/create-invoice.dto';
import { BulkChaseDto, ChaseInvoiceDto, CreateCreditNoteDto, UpdateInvoiceDto } from './dto/update-invoice.dto';
import { InvoicesRepository } from './invoices.repository';

type InvoiceLineData = { description: string; qty: number; unitPrice: number; total: number; vatCode: string };

const round2 = (n: number) => Number(n.toFixed(2));
const gbp = (n: number) => `£${n.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Net, VAT (20% on standard-rated lines only) and total. */
function totalsOf(lines: InvoiceLineData[]) {
  const subtotal = round2(lines.reduce((sum, l) => sum + l.total, 0));
  const vatAmount = round2(lines.filter((l) => l.vatCode === 'std').reduce((sum, l) => sum + l.total, 0) * 0.2);
  return { subtotal, vatAmount, total: round2(subtotal + vatAmount) };
}

/** Due date for terms like "30 days" or "30 days end of month" (the prototype's dueFrom). */
function dueFrom(from: Date, terms: string) {
  const days = Number.parseInt(terms, 10) || 30;
  const d = new Date(from.getTime() + days * 86_400_000);
  return /end of month/i.test(terms) ? new Date(d.getFullYear(), d.getMonth() + 1, 0) : d;
}

const groupOf = (kind: string) =>
  kind === 'quote' ? 'quote' : ['time', 'labour', 'sub'].includes(kind) ? 'labour' : 'materials';
const SUMMARY_LABEL: Record<string, string> = {
  quote: 'Works as quoted',
  labour: 'Labour',
  materials: 'Materials and parts',
};

@Injectable()
export class InvoicesService {
  constructor(private readonly repo: InvoicesRepository) {}

  async list(status?: string, q?: string) {
    const [all, jobsToInvoice] = await Promise.all([this.repo.findAll(undefined, q), this.repo.countJobsToInvoice()]);
    let totalInvoiced = 0;
    let totalPaid = 0;
    let totalOutstanding = 0;

    for (const inv of all) {
      if (inv.status === 'VOID') continue;
      totalInvoiced += inv.total;
      const paid = inv.status === 'PAID' ? inv.total : inv.paidAmount || 0;
      totalPaid += paid;
      if (inv.status !== 'PAID' && inv.status !== 'CREDITED') {
        totalOutstanding += Math.max(0, inv.total - paid);
      }
    }

    const items = status && status !== 'ALL' ? all.filter((i) => i.status === status) : all;

    return {
      items,
      summary: {
        totalCount: all.length,
        totalInvoiced,
        totalPaid,
        totalOutstanding,
        jobsToInvoice,
      },
    };
  }

  async create(dto: CreateInvoiceDto, actorName: string) {
    const invoiceNumber = await this.repo.nextInvoiceNumber();
    const lines = (dto.lines || []).map((l) => ({
      description: l.description.trim(),
      qty: l.qty,
      unitPrice: l.unitPrice,
      total: round2(l.qty * l.unitPrice),
      vatCode: l.vatCode || 'std',
    }));
    const { subtotal, vatAmount, total } = totalsOf(lines);

    return this.repo.create({
      invoiceNumber,
      client: { connect: { id: dto.clientId } },
      ...(dto.jobId ? { job: { connect: { id: dto.jobId } } } : {}),
      status: 'DRAFT',
      subtotal,
      vatAmount,
      total,
      dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
      notes: dto.notes?.trim() || null,
      createdBy: actorName,
      lines: { create: lines },
    });
  }

  /**
   * A draft invoice from the job's billable cost lines. The job moves to Invoiced
   * when the invoice is marked as sent, not here.
   */
  async createFromJob(jobId: number, dto: CreateFromJobDto, actorName: string) {
    const job = await this.repo.findJobForInvoicing(jobId);
    if (!job) throw new NotFoundException('Job not found');
    const open = await this.repo.findOpenInvoiceForJob(job.id);
    if (open) throw new BadRequestException(`Job ${job.jobNumber} already has invoice ${open.invoiceNumber}`);

    const billable = (job.costLines || []).filter((l) => l.billable && l.qty * l.unitSell !== 0);
    let lines: InvoiceLineData[] = billable.map((l) => ({
      description: l.description,
      qty: l.qty,
      unitPrice: l.unitSell,
      total: round2(l.qty * l.unitSell),
      vatCode: l.vatCode || 'std',
    }));
    if (dto.summarise && billable.length) {
      // One line per group and VAT code, as the prototype's summarised invoice.
      const byKey = new Map<string, InvoiceLineData>();
      for (const l of billable) {
        const label = SUMMARY_LABEL[groupOf(l.kind)];
        const key = `${label}|${l.vatCode || 'std'}`;
        const row = byKey.get(key) ?? { description: label, qty: 1, unitPrice: 0, total: 0, vatCode: l.vatCode || 'std' };
        row.unitPrice = round2(row.unitPrice + l.qty * l.unitSell);
        row.total = row.unitPrice;
        byKey.set(key, row);
      }
      lines = [...byKey.values()];
    }
    if (!lines.length && job.value > 0) {
      lines = [
        { description: `Job ${job.jobNumber}: ${job.name}`, qty: 1, unitPrice: job.value, total: job.value, vatCode: 'std' },
      ];
    }
    if (!lines.length) throw new BadRequestException('There are no billable costs to invoice');

    const invoiceNumber = await this.repo.nextInvoiceNumber();
    const { subtotal, vatAmount, total } = totalsOf(lines);
    const paymentTerms = dto.paymentTerms?.trim() || `${job.client.paymentTermsDays || 30} days`;

    const invoice = await this.repo.create({
      invoiceNumber,
      client: { connect: { id: job.clientId } },
      job: { connect: { id: job.id } },
      status: 'DRAFT',
      subtotal,
      vatAmount,
      total,
      paymentTerms,
      dueDate: dueFrom(new Date(), paymentTerms),
      createdBy: actorName,
      lines: { create: lines },
    });
    await this.repo.addJobActivity(job.id, actorName, `Invoice ${invoiceNumber} drafted, ${gbp(total)} including VAT`);
    return invoice;
  }

  async update(id: number, dto: UpdateInvoiceDto, actorName = 'System') {
    const existing = await this.repo.findById(id);
    if (!existing) throw new NotFoundException('Invoice not found');

    const allowed = ['DRAFT', 'SENT', 'PARTIAL', 'PAID', 'OVERDUE', 'CREDITED', 'VOID'];
    if (dto.status && !allowed.includes(dto.status)) {
      throw new BadRequestException('Invalid invoice status');
    }

    let nextStatus = dto.status ?? existing.status;
    let nextPaidAmount = dto.paidAmount ?? existing.paidAmount;
    let paidAt = existing.paidAt;

    if (dto.paidAmount !== undefined) {
      if (nextPaidAmount >= existing.total) {
        nextStatus = 'PAID';
        paidAt = paidAt || new Date();
      } else if (nextPaidAmount > 0) {
        nextStatus = 'PARTIAL';
      }
    } else if (nextStatus === 'PAID') {
      nextPaidAmount = existing.total;
      paidAt = paidAt || new Date();
    }

    if (existing.jobId && nextStatus !== existing.status) {
      if (nextStatus === 'SENT' && existing.status === 'DRAFT') {
        await this.repo.markJobInvoiced(existing.jobId, existing.invoiceNumber, actorName);
      } else if (nextStatus === 'VOID') {
        await this.repo.addJobActivity(existing.jobId, actorName, `Invoice ${existing.invoiceNumber} voided`);
      } else if (nextStatus === 'PAID') {
        await this.repo.addJobActivity(existing.jobId, actorName, `Invoice ${existing.invoiceNumber} paid`);
      }
    }
    if (dto.paymentTerms !== undefined && dto.dueDate === undefined) {
      dto.dueDate = dueFrom(existing.createdAt, dto.paymentTerms).toISOString();
    }

    return this.repo.update(id, {
      status: nextStatus,
      paidAmount: nextPaidAmount,
      paidAt,
      ...(nextStatus === 'SENT' && !existing.sentAt ? { sentAt: new Date() } : {}),
      ...(dto.dueDate !== undefined ? { dueDate: dto.dueDate ? new Date(dto.dueDate) : null } : {}),
      ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
      ...(dto.paymentTerms !== undefined ? { paymentTerms: dto.paymentTerms } : {}),
    });
  }

  async bulkChase(dto: BulkChaseDto) {
    if (!dto.invoiceIds.length) throw new BadRequestException('No invoices selected');
    await this.repo.bulkStampChased(dto.invoiceIds);
    return { chased: dto.invoiceIds.length, chasedAt: new Date().toISOString() };
  }

  /** A payment reminder was emailed for an unpaid invoice. */
  async chase(id: number, dto: ChaseInvoiceDto, actorName: string) {
    const inv = await this.repo.findById(id);
    if (!inv) throw new NotFoundException('Invoice not found');
    if (!['SENT', 'PARTIAL', 'OVERDUE'].includes(inv.status)) {
      throw new BadRequestException(`Invoice ${inv.invoiceNumber} isn't waiting on payment`);
    }
    const to = dto.to?.trim();
    return this.repo.stampChased(
      inv.id,
      inv.jobId,
      actorName,
      `Payment reminder for ${inv.invoiceNumber} emailed${to ? ` to ${to}` : ''}`,
    );
  }

  listCreditNotes() {
    return this.repo.listCreditNotes();
  }

  async createCreditNote(invoiceId: number, dto: CreateCreditNoteDto, actorName: string) {
    const inv = await this.repo.findById(invoiceId);
    if (!inv) throw new NotFoundException('Invoice not found');
    const count = await this.repo.countCreditNotes();
    const creditNumber = `CN-${1000 + count + 1}`;

    const cn = await this.repo.createCreditNote({
      creditNumber,
      invoiceId: inv.id,
      amount: dto.amount,
      reason: dto.reason?.trim() || null,
      ...(dto.linesJson !== undefined ? { linesJson: dto.linesJson as Prisma.InputJsonValue } : {}),
      createdBy: actorName,
    });

    if (dto.amount >= inv.total - (inv.paidAmount || 0)) {
      await this.repo.update(inv.id, { status: 'CREDITED' });
    }
    return cn;
  }
}
