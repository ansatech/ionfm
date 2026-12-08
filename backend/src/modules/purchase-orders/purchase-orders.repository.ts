import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class PurchaseOrdersRepository {
  constructor(private readonly prisma: PrismaService) {}

  findAll(filters: { status?: string; q?: string; jobId?: number }) {
    const where: Prisma.PurchaseOrderWhereInput = {};
    if (filters.status && filters.status !== 'ALL') {
      where.status = filters.status;
    }
    if (filters.jobId) {
      where.jobId = filters.jobId;
    }
    if (filters.q) {
      const q = filters.q.trim();
      where.OR = [
        { poNumber: { contains: q, mode: 'insensitive' } },
        { supplier: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } },
        { raisedBy: { contains: q, mode: 'insensitive' } },
      ];
    }

    return this.prisma.purchaseOrder.findMany({
      where,
      include: {
        lines: { orderBy: { id: 'asc' } },
        supplierInvoices: { orderBy: { issuedAt: 'desc' } },
        job: {
          select: {
            id: true,
            jobNumber: true,
            name: true,
            type: true,
            client: { select: { name: true } },
            site: { select: { name: true, postcode: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  findById(id: number) {
    return this.prisma.purchaseOrder.findUnique({
      where: { id },
      include: {
        lines: { orderBy: { id: 'asc' } },
        supplierInvoices: true,
        job: {
          select: {
            id: true,
            jobNumber: true,
            name: true,
            type: true,
            client: { select: { name: true } },
            site: { select: { name: true, postcode: true } },
          },
        },
      },
    });
  }

  update(id: number, data: Prisma.PurchaseOrderUpdateInput) {
    return this.prisma.purchaseOrder.update({
      where: { id },
      data,
      include: {
        lines: { orderBy: { id: 'asc' } },
        job: {
          select: {
            id: true,
            jobNumber: true,
            name: true,
            type: true,
            client: { select: { name: true } },
            site: { select: { name: true, postcode: true } },
          },
        },
      },
    });
  }

  async updateLineReceived(lineId: number, receivedQty: number) {
    return this.prisma.purchaseOrderLine.update({
      where: { id: lineId },
      data: { receivedQty },
    });
  }

  countCostLinesOfPo(poId: number) {
    return this.prisma.jobCostLine.count({ where: { poId } });
  }

  /** Takes a PO's items off the job's costs (cancelled or deleted PO). */
  async removeCostLinesOfPo(poId: number, jobId: number) {
    await this.prisma.jobCostLine.deleteMany({ where: { poId } });
    await this.recomputeJobValue(jobId);
  }

  /** Same rule as JobsService: the job's value is the sell total of its billable lines. */
  async recomputeJobValue(jobId: number) {
    const lines = await this.prisma.jobCostLine.findMany({ where: { jobId, billable: true } });
    const value = lines.reduce((sum, l) => sum + l.qty * l.unitSell, 0);
    await this.prisma.job.update({ where: { id: jobId }, data: { value: Number(value.toFixed(2)) } });
  }

  createJobActivity(jobId: number, actorName: string, message: string) {
    return this.prisma.jobActivity.create({ data: { jobId, actorName, kind: 'po', message } });
  }

  async addCostLineFromPo(
    jobId: number,
    poId: number,
    description: string,
    qty: number,
    unitCost: number,
    actorName: string,
  ) {
    const unitSell = Number((unitCost * 1.2).toFixed(2));
    return this.prisma.jobCostLine.create({
      data: {
        jobId,
        poId,
        kind: 'po',
        description,
        qty,
        unitCost,
        markupPct: 20,
        unitSell,
        vatCode: 'std',
        addedBy: actorName,
      },
    });
  }

  delete(id: number) {
    return this.prisma.purchaseOrder.delete({ where: { id } });
  }

  listSupplierInvoices(status?: string, supplier?: string) {
    return this.prisma.supplierInvoice.findMany({
      where: {
        ...(status && status !== 'ALL' ? { status } : {}),
        ...(supplier ? { supplierName: { contains: supplier, mode: 'insensitive' } } : {}),
      },
      include: {
        po: { select: { id: true, poNumber: true, total: true } },
        job: { select: { id: true, jobNumber: true, name: true } },
      },
      orderBy: { issuedAt: 'desc' },
    });
  }

  createSupplierInvoice(data: Prisma.SupplierInvoiceUncheckedCreateInput) {
    return this.prisma.supplierInvoice.create({
      data,
      include: {
        po: { select: { id: true, poNumber: true, total: true } },
        job: { select: { id: true, jobNumber: true, name: true } },
      },
    });
  }

  updateSupplierInvoice(id: number, data: Prisma.SupplierInvoiceUpdateInput) {
    return this.prisma.supplierInvoice.update({
      where: { id },
      data,
      include: {
        po: { select: { id: true, poNumber: true, total: true } },
        job: { select: { id: true, jobNumber: true, name: true } },
      },
    });
  }
}
