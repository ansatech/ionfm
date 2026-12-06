import { Injectable, NotFoundException } from '@nestjs/common';
import { UpdatePoDto } from './dto/update-po.dto';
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
      RECEIVED: 0,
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

  async update(id: number, dto: UpdatePoDto) {
    const existing = await this.repo.findById(id);
    if (!existing) throw new NotFoundException('Purchase order not found');

    const qty = dto.qty ?? existing.qty;
    const unitPrice = dto.unitPrice ?? existing.unitPrice;

    return this.repo.update(id, {
      ...(dto.status !== undefined ? { status: dto.status } : {}),
      ...(dto.supplier !== undefined ? { supplier: dto.supplier.trim() } : {}),
      ...(dto.description !== undefined ? { description: dto.description.trim() } : {}),
      qty,
      unitPrice,
      total: qty * unitPrice,
    });
  }

  async remove(id: number) {
    const existing = await this.repo.findById(id);
    if (!existing) throw new NotFoundException('Purchase order not found');
    await this.repo.delete(id);
    return { ok: true };
  }
}
