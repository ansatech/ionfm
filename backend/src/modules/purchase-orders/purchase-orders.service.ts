import { Injectable, NotFoundException } from '@nestjs/common';
import {
  CreateSupplierInvoiceDto,
  ReceivePoDto,
  UpdatePoDto,
  UpdateSupplierInvoiceDto,
} from './dto/update-po.dto';
import { PurchaseOrdersRepository } from './purchase-orders.repository';

@Injectable()
export class PurchaseOrdersService {
  constructor(private readonly repo: PurchaseOrdersRepository) {}

  async list(query: { status?: string; q?: string; jobId?: string }) {
    const jobId = query.jobId ? Number(query.jobId) : undefined;
    const allItems = await this.repo.findAll({ q: query.q, jobId });

    const byStatus: Record<string, number> = {
      RAISED: 0,
      APPROVED: 0,
      ORDERED: 0,
      PARTIAL: 0,
      RECEIVED: 0,
      IN_QUERY: 0,
      INVOICED: 0,
      CANCELLED: 0,
    };
    let totalValue = 0;
    for (const item of allItems) {
      byStatus[item.status] = (byStatus[item.status] || 0) + 1;
      if (item.status !== 'CANCELLED') {
        totalValue += item.total || 0;
      }
    }

    const items =
      query.status && query.status !== 'ALL'
        ? allItems.filter((i) => i.status === query.status)
        : allItems;

    return {
      items,
      summary: {
        totalCount: allItems.length,
        totalValue,
        byStatus,
      },
    };
  }

  async update(id: number, dto: UpdatePoDto, actorName = 'System') {
    const existing = await this.repo.findById(id);
    if (!existing) throw new NotFoundException('Purchase order not found');

    if (dto.status === 'CANCELLED' && existing.status !== 'CANCELLED') {
      await this.repo.removeCostLinesOfPo(id, existing.jobId);
      await this.repo.createJobActivity(
        existing.jobId,
        actorName,
        `${existing.poNumber} cancelled and its items taken off the costs`,
      );
    }

    const qty = dto.qty ?? existing.qty;
    const unitPrice = dto.unitPrice ?? existing.unitPrice;
    const total = dto.qty !== undefined || dto.unitPrice !== undefined ? qty * unitPrice : existing.total;

    return this.repo.update(id, {
      ...(dto.status !== undefined ? { status: dto.status } : {}),
      ...(dto.supplier !== undefined ? { supplier: dto.supplier.trim() } : {}),
      ...(dto.description !== undefined ? { description: dto.description.trim() } : {}),
      ...(dto.deliveryType !== undefined ? { deliveryType: dto.deliveryType } : {}),
      ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
      ...(dto.queryReason !== undefined ? { queryReason: dto.queryReason } : {}),
      qty,
      unitPrice,
      total,
    });
  }

  async receive(id: number, dto: ReceivePoDto, actorName: string) {
    const po = await this.repo.findById(id);
    if (!po) throw new NotFoundException('Purchase order not found');

    // POs raised from the job page are already in the costs; older ones and the
    // engineer app's go in as their items arrive.
    const costedAtRaise = (await this.repo.countCostLinesOfPo(id)) > 0;
    let received = 0;
    for (const row of dto.lines) {
      const line = po.lines.find((l) => l.id === row.lineId);
      if (!line) continue;
      const nextRec = Math.min(line.qty, Math.max(0, row.receivedQty));
      const delta = nextRec - line.receivedQty;
      await this.repo.updateLineReceived(line.id, nextRec);
      if (delta > 0) received += delta;
      if (delta > 0 && !costedAtRaise) {
        await this.repo.addCostLineFromPo(
          po.jobId,
          po.id,
          `${po.poNumber}: ${line.description}`,
          delta,
          line.unitCost,
          actorName,
        );
      }
    }

    if (!costedAtRaise && received > 0) await this.repo.recomputeJobValue(po.jobId);

    const refreshed = await this.repo.findById(id);
    if (!refreshed) return null;
    const allRec = refreshed.lines.length > 0 && refreshed.lines.every((l) => l.receivedQty >= l.qty);
    const anyRec = refreshed.lines.some((l) => l.receivedQty > 0);
    const nextStatus = allRec ? 'RECEIVED' : anyRec ? 'PARTIAL' : refreshed.status;
    if (received > 0) {
      await this.repo.createJobActivity(
        po.jobId,
        actorName,
        `${po.poNumber}: ${received} item${received === 1 ? '' : 's'} received${allRec ? ', all in' : ''}`,
      );
    }

    return this.repo.update(id, { status: nextStatus });
  }

  async remove(id: number) {
    const existing = await this.repo.findById(id);
    if (!existing) throw new NotFoundException('Purchase order not found');
    await this.repo.removeCostLinesOfPo(id, existing.jobId);
    await this.repo.delete(id);
    return { ok: true };
  }

  listSupplierInvoices(status?: string, supplier?: string) {
    return this.repo.listSupplierInvoices(status, supplier);
  }

  async createSupplierInvoice(dto: CreateSupplierInvoiceDto) {
    const vatAmount = dto.vatAmount ?? Number((dto.netAmount * 0.2).toFixed(2));
    const totalAmount = Number((dto.netAmount + vatAmount).toFixed(2));
    let status = 'To check';
    let queryNote: string | null = null;
    let jobId = dto.jobId ?? null;

    if (dto.poId) {
      const po = await this.repo.findById(dto.poId);
      if (po) {
        if (!jobId) jobId = po.jobId;
        if (dto.netAmount > po.total + 0.01) {
          status = 'In query';
          queryNote = `Invoice net (£${dto.netAmount.toFixed(2)}) exceeds PO total (£${po.total.toFixed(2)})`;
          await this.repo.update(po.id, { status: 'IN_QUERY', queryReason: queryNote });
        } else {
          status = 'Approved';
          await this.repo.update(po.id, { status: 'INVOICED' });
        }
      }
    }

    return this.repo.createSupplierInvoice({
      poId: dto.poId ?? null,
      supplierName: dto.supplierName.trim(),
      jobId,
      invoiceNumber: dto.invoiceNumber.trim(),
      netAmount: dto.netAmount,
      vatAmount,
      totalAmount,
      status,
      queryNote,
      fileDataUrl: dto.fileDataUrl || null,
    });
  }

  updateSupplierInvoice(id: number, dto: UpdateSupplierInvoiceDto) {
    return this.repo.updateSupplierInvoice(id, {
      ...(dto.status !== undefined ? { status: dto.status } : {}),
      ...(dto.status === 'Paid' ? { paidAt: new Date() } : {}),
      ...(dto.queryNote !== undefined ? { queryNote: dto.queryNote } : {}),
    });
  }
}
