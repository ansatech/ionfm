import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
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
      if (inv.status === 'PAID') totalPaid += inv.total;
      else totalOutstanding += inv.total;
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

    const lines: { description: string; qty: number; unitPrice: number; total: number }[] = [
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
    const subtotal = lines.reduce((sum, l) => sum + l.total, 0);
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

  async updateStatus(id: number, status: string) {
    const existing = await this.repo.findById(id);
    if (!existing) throw new NotFoundException('Invoice not found');
    const allowed = ['DRAFT', 'SENT', 'PAID', 'VOID'];
    if (!allowed.includes(status)) throw new BadRequestException('Invalid invoice status');

    return this.repo.update(id, {
      status,
      ...(status === 'PAID' ? { paidAt: new Date() } : {}),
    });
  }
}
