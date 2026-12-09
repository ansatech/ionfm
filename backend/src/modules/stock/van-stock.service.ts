import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

/* Van stock: StockItem rows on an engineer (engineerId), their StockMovement history, and the job cost
   lines that booked them out (JobCostLine.stockItemId). */

export type VanAddBody = { name?: string; qty?: number; unitCost?: number; minQty?: number; reason?: string };
export type VanMoveBody = { to?: string; qty?: number; reason?: string };
export type VanCountBody = { qty?: number; minQty?: number; unitCost?: number; reason?: string };

const n0 = (v: unknown) => Math.max(0, Math.round(Number(v) || 0));

@Injectable()
export class VanStockService {
  constructor(private readonly prisma: PrismaService) {}

  /** Every van's stock, the change log and what was used on jobs. */
  async vans() {
    const engs = await this.prisma.engineer.findMany({ select: { id: true, code: true } });
    const code = new Map(engs.map((e) => [e.id, e.code]));
    const [items, moves, used] = await Promise.all([
      this.prisma.stockItem.findMany({
        where: { engineerId: { not: null } },
        include: { engineer: { select: { code: true } } },
        orderBy: { name: 'asc' },
      }),
      this.prisma.stockMovement.findMany({
        include: { stockItem: { select: { engineer: { select: { code: true } } } } },
        orderBy: { createdAt: 'desc' },
        take: 500,
      }),
      this.prisma.jobCostLine.findMany({
        where: { stockItemId: { not: null } },
        include: { job: { select: { jobNumber: true, type: true, name: true, category: true } } },
        orderBy: { createdAt: 'asc' },
      }),
    ]);
    const vanOf = new Map(items.map((i) => [i.id, i.engineer?.code ?? '']));
    return {
      lines: items.map((i) => ({
        id: i.id,
        eng: i.engineer?.code ?? '',
        d: i.name,
        qty: i.qty,
        cost: i.unitCost,
        min: i.minQty,
      })),
      log: moves.map((m) => ({
        id: m.id,
        eng: (m.engineerId ? code.get(m.engineerId) : m.stockItem.engineer?.code) ?? '',
        d: m.createdAt.toISOString(),
        who: m.actorName,
        t: m.reason,
        po: m.poNumber || '',
      })),
      used: used.map((l) => ({
        no: l.job.jobNumber,
        type: String(l.job.type).toLowerCase(),
        name: l.job.name,
        cat: l.job.category,
        d: l.description,
        qty: l.qty,
        eng: (l.engineerId ? code.get(l.engineerId) : null) ?? vanOf.get(l.stockItemId!) ?? '',
        by: l.addedBy || '',
      })),
    };
  }

  private async engineer(code: string) {
    const e = await this.prisma.engineer.findUnique({ where: { code } });
    if (!e) throw new NotFoundException(`No engineer ${code}`);
    return e;
  }

  private async log(stockItemId: number, delta: number, reason: string, actorName: string) {
    const item = await this.prisma.stockItem.findUnique({ where: { id: stockItemId }, select: { engineerId: true } });
    return this.prisma.stockMovement.create({
      data: { stockItemId, delta, reason, actorName, engineerId: item?.engineerId ?? null },
    });
  }

  /** Add stock to a van: onto the line with the same name, or a new line. */
  async add(code: string, body: VanAddBody, actor: string) {
    const e = await this.engineer(code);
    const name = String(body.name ?? '').trim();
    const qty = n0(body.qty);
    if (!name || !qty) throw new BadRequestException('Add the item and quantity');
    return this.addTo(e, name, qty, body, actor, body.reason || `${qty} × ${name} added to ${e.name}'s van`);
  }

  private async addTo(
    e: { id: number; code: string; name: string },
    name: string,
    qty: number,
    o: { unitCost?: number; minQty?: number },
    actor: string,
    reason: string,
  ) {
    const ex = await this.prisma.stockItem.findFirst({
      where: { engineerId: e.id, name: { equals: name, mode: 'insensitive' } },
    });
    const item = ex
      ? await this.prisma.stockItem.update({
          where: { id: ex.id },
          data: { qty: ex.qty + qty, ...(o.unitCost ? { unitCost: Number(o.unitCost) } : {}) },
        })
      : await this.prisma.stockItem.create({
          data: {
            sku: `VAN-${e.code}-${Date.now().toString(36).toUpperCase()}${Math.floor(Math.random() * 1e4)}`,
            name,
            category: 'Van stock',
            location: `${e.name}'s van`,
            engineerId: e.id,
            qty,
            minQty: o.minQty == null ? 2 : n0(o.minQty),
            unitCost: Number(o.unitCost) || 0,
          },
        });
    await this.log(item.id, qty, reason, actor);
    return item;
  }

  /** Move some of a line to another van. */
  async move(id: number, body: VanMoveBody, actor: string) {
    const item = await this.prisma.stockItem.findUnique({ where: { id }, include: { engineer: true } });
    if (!item || !item.engineer) throw new NotFoundException('Stock line not found');
    const to = await this.engineer(String(body.to ?? ''));
    const qty = n0(body.qty);
    if (!qty || qty > item.qty) throw new BadRequestException(`Enter a quantity up to ${item.qty}`);
    const reason = body.reason || `${qty} × ${item.name} moved from ${item.engineer.name} to ${to.name}`;
    await this.prisma.stockItem.update({ where: { id }, data: { qty: item.qty - qty } });
    await this.log(id, -qty, reason, actor);
    await this.addTo(to, item.name, qty, { unitCost: item.unitCost, minQty: item.minQty }, actor, reason);
    if (item.qty - qty === 0) await this.detach(id);
    return { ok: true };
  }

  /** Set the count, minimum and cost of a line. */
  async count(id: number, body: VanCountBody, actor: string) {
    const item = await this.prisma.stockItem.findUnique({ where: { id }, include: { engineer: true } });
    if (!item) throw new NotFoundException('Stock line not found');
    const qty = body.qty == null ? item.qty : n0(body.qty);
    await this.prisma.stockItem.update({
      where: { id },
      data: {
        qty,
        ...(body.minQty != null ? { minQty: n0(body.minQty) } : {}),
        ...(body.unitCost != null ? { unitCost: Math.max(0, Number(body.unitCost) || 0) } : {}),
      },
    });
    if (qty !== item.qty)
      await this.log(
        id,
        qty - item.qty,
        body.reason || `${item.name} on ${item.engineer?.name ?? 'the'}'s van counted, ${item.qty} changed to ${qty}`,
        actor,
      );
    return { ok: true };
  }

  /** Take a line off the van. It is kept, with its history, but no longer on any van. */
  async remove(id: number, reason: string | undefined, actor: string) {
    const item = await this.prisma.stockItem.findUnique({ where: { id }, include: { engineer: true } });
    if (!item) throw new NotFoundException('Stock line not found');
    await this.log(id, -item.qty, reason || `${item.name} removed from ${item.engineer?.name ?? 'the'}'s van`, actor);
    await this.detach(id);
    return { ok: true };
  }

  private detach(id: number) {
    return this.prisma.stockItem.update({
      where: { id },
      data: { qty: 0, engineerId: null, location: 'Removed from van' },
    });
  }
}
