import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import { BulkChaseDto, CreateCreditNoteDto, UpdateInvoiceDto } from './dto/update-invoice.dto';
import { InvoicesRepository } from './invoices.repository';

@Injectable()
export class InvoicesService {
  constructor(private readonly repo: InvoicesRepository) {}

  async list(status?: string, q?: string) {
    const all = await this.repo.findAll(undefined, q);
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
      },
    };
  }

  async create(dto: CreateInvoiceDto, actorName: string) {
    const count = await this.repo.count();
    const invoiceNumber = `ION${2400 + count + 1}`;
    const lines = (dto.lines || []).map((l) => ({
      description: l.description.trim(),
      qty: l.qty,
      unitPrice: l.unitPrice,
      total: l.qty * l.unitPrice,
    }));
    const subtotal = lines.reduce((sum, l) => sum + l.total, 0);
    const vatAmount = Number((subtotal * 0.2).toFixed(2));
    const total = Number((subtotal + vatAmount).toFixed(2));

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

  async createFromJob(jobId: number, actorName: string) {
    const job = await this.repo.findJobForInvoicing(jobId);
    if (!job) throw new NotFoundException('Job not found');

    const itemCostLines = (job.costLines || []).filter((l) => l.kind === 'item');
    const lines: { description: string; qty: number; unitPrice: number; total: number }[] =
      itemCostLines.length > 0
        ? itemCostLines.map((l) => ({
            description: l.description,
            qty: Math.max(1, Math.round(l.qty)),
            unitPrice: l.unitSell,
            total: Number((l.qty * l.unitSell).toFixed(2)),
          }))
        : [
            {
              description: `Job #${job.jobNumber}: ${job.name}`,
              qty: 1,
              unitPrice: job.value || 0,
              total: job.value || 0,
            },
            ...job.materials.map((m) => ({
              description: `Material: ${m.name}`,
              qty: m.qty,
              unitPrice: m.unitPrice,
              total: m.qty * m.unitPrice,
            })),
          ];

    const count = await this.repo.count();
    const invoiceNumber = `ION${2400 + count + 1}`;
    const subtotal = Number(lines.reduce((sum, l) => sum + l.total, 0).toFixed(2));
    const vatAmount = Number((subtotal * 0.2).toFixed(2));
    const total = Number((subtotal + vatAmount).toFixed(2));
    const dueDate = new Date(Date.now() + (job.client.paymentTermsDays || 30) * 86400000);

    const invoice = await this.repo.create({
      invoiceNumber,
      client: { connect: { id: job.clientId } },
      job: { connect: { id: job.id } },
      status: 'DRAFT',
      subtotal,
      vatAmount,
      total,
      dueDate,
      createdBy: actorName,
      lines: { create: lines },
    });

    await this.repo.markJobInvoiced(job.id, invoiceNumber, actorName);
    return invoice;
  }

  async update(id: number, dto: UpdateInvoiceDto) {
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
