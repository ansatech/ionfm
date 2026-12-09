import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { AdjustStockDto, CreateStockItemDto } from './dto/stock.dto';
import { StockRepository } from './stock.repository';

@Injectable()
export class StockService {
  constructor(private readonly repo: StockRepository) {}

  async list(q?: string, engineerId?: string) {
    const items = await this.repo.findAll(q, engineerId ? Number(engineerId) : undefined);
    const lowStockCount = items.filter((i) => i.qty <= i.minQty).length;
    return { items, lowStockCount };
  }

  create(dto: CreateStockItemDto) {
    return this.repo.create({
      sku: dto.sku.trim().toUpperCase(),
      name: dto.name.trim(),
      category: dto.category?.trim() || 'General',
      location: dto.location?.trim() || 'Main Warehouse',
      qty: dto.qty ?? 0,
      minQty: dto.minQty ?? 5,
      unitCost: dto.unitCost ?? 0,
      ...(dto.engineerId ? { engineer: { connect: { id: dto.engineerId } } } : {}),
    });
  }

  update(id: number, dto: Partial<CreateStockItemDto>) {
    return this.repo.update(id, {
      ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
      ...(dto.category !== undefined ? { category: dto.category.trim() } : {}),
      ...(dto.location !== undefined ? { location: dto.location.trim() } : {}),
      ...(dto.minQty !== undefined ? { minQty: dto.minQty } : {}),
      ...(dto.unitCost !== undefined ? { unitCost: dto.unitCost } : {}),
    });
  }

  async adjust(id: number, dto: AdjustStockDto, actorName: string) {
    const item = await this.repo.findById(id);
    if (!item) throw new NotFoundException('Stock item not found');
    const nextQty = item.qty + dto.delta;
    if (nextQty < 0) throw new BadRequestException('Stock quantity cannot be negative');
    return this.repo.adjust(id, nextQty, dto.delta, dto.reason.trim(), actorName, item.engineerId);
  }
}
