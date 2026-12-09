import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

/* The purchase orders pages (list, PO page, supplier invoices) work on the prototype's shape of an order
   and an invoice. This maps that shape to and from PurchaseOrder / PurchaseOrderLine (orders for a job),
   GeneralPurchaseOrder (orders not for a job) and SupplierInvoice. Fields with a column are kept in it; the
   page's extra detail (approval, hold, query, receipt, activity...) is kept in dataJson. */

type Obj = Record<string, unknown>;
export type RegItem = { id?: number; d: string; code?: string; qty: number; cost: number; got?: number };
export type RegPo = Obj & {
  id?: number;
  no?: string;
  sup: string;
  type?: string;
  status?: string;
  by?: string;
  app?: boolean;
  d?: string;
  notes?: string;
  items: RegItem[];
  j: Obj & { gen?: boolean; no?: number };
  gen?: string;
  van?: string;
  query?: { why?: string } | null;
};
export type RegInv = Obj & {
  id?: number;
  no: string;
  sup: string;
  po?: string;
  job?: number;
  amt: number;
  d?: string;
  st?: string;
  net?: number;
  vat?: number;
};

const CODE: Record<string, string> = {
  Draft: 'DRAFT',
  Raised: 'RAISED',
  Sent: 'ORDERED',
  'Partially received': 'PARTIAL',
  Received: 'RECEIVED',
  Cancelled: 'CANCELLED',
};
const LABEL: Record<string, string> = {
  DRAFT: 'Draft',
  RAISED: 'Raised',
  APPROVED: 'Raised',
  ORDERED: 'Sent',
  PARTIAL: 'Partially received',
  RECEIVED: 'Received',
  CANCELLED: 'Cancelled',
};
/** Older invoice statuses, as the first API wrote them. */
const INV_ST: Record<string, string> = { 'In query': 'Query', Approved: 'Matched' };

const PO_COLS = ['id', 'no', 'sup', 'type', 'status', 'by', 'app', 'notes', 'items', 'j'];
const INV_COLS = ['id', 'no', 'sup', 'po', 'job', 'amt', 'st'];
const omit = (o: Obj, keys: string[]) => Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k)));
const asObj = (v: unknown): Obj => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : {});
const r2 = (n: number) => Number(n.toFixed(2));
const int = (n: unknown) => Math.max(0, Math.round(Number(n) || 0));

const JOB_SELECT = {
  id: true,
  jobNumber: true,
  name: true,
  type: true,
  category: true,
  orderRef: true,
  client: { select: { name: true } },
  site: { select: { name: true, address: true, postcode: true } },
} satisfies Prisma.JobSelect;
const PO_INCLUDE = {
  lines: { orderBy: { id: 'asc' } },
  job: { select: JOB_SELECT },
} satisfies Prisma.PurchaseOrderInclude;
const INV_INCLUDE = {
  po: { select: { poNumber: true, total: true } },
  generalPo: { select: { poNumber: true, total: true } },
  job: { select: { jobNumber: true } },
} satisfies Prisma.SupplierInvoiceInclude;

type JobPoRow = Prisma.PurchaseOrderGetPayload<{ include: typeof PO_INCLUDE }>;
type GenPoRow = Prisma.GeneralPurchaseOrderGetPayload<object>;
type InvRow = Prisma.SupplierInvoiceGetPayload<{ include: typeof INV_INCLUDE }>;
type JobRow = Prisma.JobGetPayload<{ select: typeof JOB_SELECT }>;

@Injectable()
export class PoRegisterService {
  constructor(private readonly prisma: PrismaService) {}

  /* ---------- reading ---------- */

  private jobOf(j: JobRow) {
    const addr = [j.site.address, j.site.postcode].filter(Boolean).join(', ');
    return {
      no: j.jobNumber,
      type: String(j.type).toLowerCase(),
      name: j.name,
      cat: j.category,
      cl: j.client.name,
      site: j.site.name,
      siteName: j.site.name,
      ref: j.orderRef || '',
      siteAddr: addr,
    };
  }

  /** A job order in the page's shape. Orders raised on the job page or in the app have no dataJson yet. */
  private jobPoView(r: JobPoRow, supAddr: Map<string, string>) {
    const data = asObj(r.dataJson);
    const j = this.jobOf(r.job);
    const status = LABEL[r.status] ?? this.statusFromLines(r.lines);
    return {
      acts: [],
      addr: r.deliveryType === 'Collection' ? supAddr.get(r.supplier) || '' : j.siteAddr,
      d: r.createdAt.toISOString(),
      ...data,
      id: r.id,
      no: r.poNumber,
      sup: r.supplier,
      type: ['Delivery', 'Collection', 'Other'].includes(r.deliveryType) ? r.deliveryType : 'Delivery',
      status,
      by: r.raisedBy,
      app: r.fromApp,
      notes: r.notes || '',
      items: r.lines.map((l) => ({
        id: l.id,
        d: l.description,
        code: l.code || '',
        qty: l.qty,
        cost: l.unitCost,
        got: l.receivedQty,
      })),
      j,
    };
  }

  /** IN_QUERY and INVOICED were statuses of the first API: read them from what has arrived. */
  private statusFromLines(lines: { qty: number; receivedQty: number }[]) {
    if (lines.length && lines.every((l) => l.receivedQty >= l.qty)) return 'Received';
    if (lines.some((l) => l.receivedQty > 0)) return 'Partially received';
    return 'Sent';
  }

  private genPoView(r: GenPoRow) {
    const data = asObj(r.dataJson);
    return {
      acts: [],
      addr: '',
      d: r.createdAt.toISOString(),
      items: [],
      ...data,
      id: r.id,
      no: r.poNumber,
      sup: r.supplier,
      type: r.deliveryType,
      status: LABEL[r.status] ?? 'Raised',
      by: r.raisedBy,
      app: r.fromApp,
      notes: r.notes || '',
      gen: r.purpose,
      j: { gen: true, no: 0 },
    };
  }

  private invView(r: InvRow) {
    const data = asObj(r.dataJson);
    const po = r.po ?? r.generalPo;
    return {
      log: [],
      poAmt: po ? r2(po.total * 1.2) : 0,
      d: r.issuedAt.toISOString(),
      net: r.netAmount,
      vat: r.vatAmount,
      ...(r.queryNote ? { why: r.queryNote } : {}),
      ...(r.fileDataUrl && !data.fileObj ? { fileObj: { name: 'Invoice', kind: 'other', url: r.fileDataUrl } } : {}),
      ...data,
      id: r.id,
      no: r.invoiceNumber,
      sup: r.supplierName,
      po: po?.poNumber ?? String(data.po ?? ''),
      job: r.job?.jobNumber ?? 0,
      amt: r.totalAmount,
      st: INV_ST[r.status] ?? r.status,
    };
  }

  private async supplierAddresses() {
    const sups = await this.prisma.supplier.findMany({ select: { name: true, address: true } });
    return new Map(sups.map((s) => [s.name, s.address || '']));
  }

  async poByNumber(no: string) {
    const [jp, gp] = await Promise.all([
      this.prisma.purchaseOrder.findUnique({ where: { poNumber: no }, include: PO_INCLUDE }),
      this.prisma.generalPurchaseOrder.findUnique({ where: { poNumber: no } }),
    ]);
    if (jp) return this.jobPoView(jp, await this.supplierAddresses());
    if (gp) return this.genPoView(gp);
    throw new NotFoundException(`No purchase order ${no}`);
  }

  /** Everything the purchase orders pages show: orders, supplier invoices and the open jobs to pick from. */
  async register() {
    const [jobPos, genPos, invs, supAddr, jobs] = await Promise.all([
      this.prisma.purchaseOrder.findMany({ include: PO_INCLUDE, orderBy: { createdAt: 'desc' } }),
      this.prisma.generalPurchaseOrder.findMany({ orderBy: { createdAt: 'desc' } }),
      this.prisma.supplierInvoice.findMany({ include: INV_INCLUDE, orderBy: { issuedAt: 'desc' } }),
      this.supplierAddresses(),
      this.pickJobs(),
    ]);
    const pos = [...jobPos.map((r) => this.jobPoView(r, supAddr)), ...genPos.map((r) => this.genPoView(r))].sort(
      (a, b) => +new Date(String(b.d)) - +new Date(String(a.d)),
    );
    return { pos, invs: invs.map((r) => this.invView(r)), jobs };
  }

  /** Open jobs for "Raise a purchase order" and "Invoice with no PO" (jobPick). */
  private async pickJobs() {
    const today = new Date().toISOString().slice(0, 10);
    const jobs = await this.prisma.job.findMany({
      where: { type: { not: 'QUOTE' }, status: { notIn: ['INVOICED', 'ARCHIVED'] } },
      select: {
        ...JOB_SELECT,
        status: true,
        visits: {
          select: { date: true, engineer: { select: { name: true } } },
          orderBy: { date: 'asc' },
        },
        _count: { select: { purchaseOrders: true } },
      },
      orderBy: { jobNumber: 'desc' },
    });
    return jobs.map((j) => {
      const v = j.visits.find((x) => x.date >= today) ?? j.visits[j.visits.length - 1];
      return {
        ...this.jobOf(j),
        status: j.status,
        eng: v?.engineer?.name ?? '',
        vd: v?.date ?? '',
        npos: j._count.purchaseOrders,
      };
    });
  }

  /* ---------- numbering ---------- */

  /** PO-1051, PO-1052, ... across job orders and orders not for a job, skipping numbers already used. */
  async nextNumber() {
    const [a, b] = await Promise.all([this.prisma.purchaseOrder.count(), this.prisma.generalPurchaseOrder.count()]);
    let n = 1050 + a + b + 1;
    for (;;) {
      const no = `PO-${n}`;
      const [x, y] = await Promise.all([
        this.prisma.purchaseOrder.findUnique({ where: { poNumber: no }, select: { id: true } }),
        this.prisma.generalPurchaseOrder.findUnique({ where: { poNumber: no }, select: { id: true } }),
      ]);
      if (!x && !y) return no;
      n++;
    }
  }

  /* ---------- writing orders ---------- */

  private cleanItems(items: unknown): RegItem[] {
    if (!Array.isArray(items)) return [];
    return items.map((x) => {
      const it = asObj(x);
      return {
        ...(typeof it.id === 'number' ? { id: it.id } : {}),
        d: String(it.d ?? '').trim(),
        code: String(it.code ?? ''),
        qty: int(it.qty),
        cost: Number(it.cost) || 0,
        got: int(it.got),
      };
    });
  }

  private summary(items: RegItem[]) {
    const net = r2(items.reduce((a, i) => a + i.qty * i.cost, 0));
    const qty = items.reduce((a, i) => a + i.qty, 0);
    const description = !items.length
      ? 'No items yet'
      : items.length === 1
        ? items[0].d
        : `${items[0].d} (+${items.length - 1} more)`;
    return { net, qty, description };
  }

  /** Raise an order from the purchase orders pages. The number comes from here. */
  async create(body: RegPo, actor: string) {
    if (!body?.sup?.trim()) throw new BadRequestException('Choose the supplier');
    const items = this.cleanItems(body.items);
    const no = await this.nextNumber();
    const status = CODE[String(body.status)] ?? 'RAISED';
    const s = this.summary(items);
    if (body.j?.gen || !body.j?.no) {
      const row = await this.prisma.generalPurchaseOrder.create({
        data: {
          poNumber: no,
          supplier: body.sup.trim(),
          purpose: String(body.gen || 'Other'),
          status,
          deliveryType: String(body.type || 'Delivery'),
          raisedBy: String(body.by || actor),
          notes: body.notes ? String(body.notes) : null,
          total: s.net,
          fromApp: !!body.app,
          dataJson: this.genData({ ...body, items: [] }) as Prisma.InputJsonValue,
        },
      });
      return this.saveGeneral(row, { ...body, no }, actor);
    }
    const job = await this.prisma.job.findUnique({ where: { jobNumber: Number(body.j.no) } });
    if (!job) throw new BadRequestException(`No job ${body.j.no}`);
    const row = await this.prisma.purchaseOrder.create({
      data: {
        poNumber: no,
        jobId: job.id,
        supplier: body.sup.trim(),
        description: s.description,
        qty: s.qty,
        unitPrice: s.qty ? r2(s.net / s.qty) : 0,
        total: s.net,
        raisedBy: String(body.by || actor),
        status,
        deliveryType: String(body.type || 'Delivery'),
        notes: body.notes ? String(body.notes) : null,
        fromApp: !!body.app,
      },
      include: PO_INCLUDE,
    });
    await this.prisma.jobActivity.create({
      data: { jobId: job.id, actorName: actor, kind: 'po', message: `Raised ${no} with ${row.supplier}` },
    });
    return this.saveJob(row, { ...body, no }, actor);
  }

  /** Save an order as the page has it now. */
  async save(no: string, body: RegPo, actor: string) {
    const [jp, gp] = await Promise.all([
      this.prisma.purchaseOrder.findUnique({ where: { poNumber: no }, include: PO_INCLUDE }),
      this.prisma.generalPurchaseOrder.findUnique({ where: { poNumber: no } }),
    ]);
    if (jp) return this.saveJob(jp, body, actor);
    if (gp) return this.saveGeneral(gp, body, actor);
    throw new NotFoundException(`No purchase order ${no}`);
  }

  private genData(body: RegPo) {
    return omit(body, PO_COLS.filter((k) => k !== 'items'));
  }

  private async saveGeneral(row: GenPoRow, body: RegPo, actor: string) {
    const prevItems = this.cleanItems(asObj(row.dataJson).items);
    const items = this.cleanItems(body.items).map((it, n) => ({ ...it, id: n + 1 }));
    const s = this.summary(items);
    const saved = await this.prisma.generalPurchaseOrder.update({
      where: { id: row.id },
      data: {
        supplier: String(body.sup || row.supplier).trim(),
        purpose: String(body.gen || row.purpose),
        status: CODE[String(body.status)] ?? row.status,
        deliveryType: String(body.type || row.deliveryType),
        raisedBy: String(body.by || row.raisedBy),
        notes: body.notes ? String(body.notes) : null,
        total: s.net,
        fromApp: !!body.app,
        dataJson: this.genData({ ...body, items }) as Prisma.InputJsonValue,
      },
    });
    // Van stock goes onto the van as it is received.
    if (saved.purpose === 'Van stock' && body.van) {
      for (const it of items) {
        const was = prevItems.find((p) => p.id === it.id && p.d === it.d)?.got ?? 0;
        const delta = (it.got ?? 0) - was;
        if (delta > 0) await this.toVan(String(body.van), it, delta, saved.poNumber, actor);
      }
    }
    return this.genPoView(saved);
  }

  /** Received van stock: adds to the line on that van with the same name, or starts one. */
  private async toVan(code: string, it: RegItem, delta: number, poNumber: string, actor: string) {
    const eng = await this.prisma.engineer.findUnique({ where: { code } });
    if (!eng) return;
    let item = await this.prisma.stockItem.findFirst({
      where: { engineerId: eng.id, name: { equals: it.d, mode: 'insensitive' } },
    });
    if (!item)
      item = await this.prisma.stockItem.create({
        data: {
          sku: `VAN-${eng.code}-${Date.now().toString(36).toUpperCase()}${Math.floor(Math.random() * 1e4)}`,
          name: it.d,
          category: 'Van stock',
          location: `${eng.name}'s van`,
          engineerId: eng.id,
          qty: 0,
          minQty: 2,
          unitCost: it.cost,
        },
      });
    await this.prisma.$transaction([
      this.prisma.stockItem.update({
        where: { id: item.id },
        data: { qty: item.qty + delta, ...(it.cost ? { unitCost: it.cost } : {}) },
      }),
      this.prisma.stockMovement.create({
        data: {
          stockItemId: item.id,
          delta,
          reason: `${delta} × ${it.d} added to ${eng.name}'s van from ${poNumber}`,
          actorName: actor,
          poNumber,
          engineerId: eng.id,
        },
      }),
    ]);
  }

  private async saveJob(row: JobPoRow, body: RegPo, actor: string) {
    const items = this.cleanItems(body.items);
    const s = this.summary(items);
    const prev = new Map(row.lines.map((l) => [l.id, l]));
    const status = CODE[String(body.status)] ?? row.status;
    const received: { d: string; delta: number; cost: number }[] = [];

    await this.prisma.$transaction(async (tx) => {
      const keep = new Set<number>();
      for (const it of items) {
        const was = it.id ? prev.get(it.id) : undefined;
        const got = it.got ?? 0;
        if (was) {
          keep.add(was.id);
          await tx.purchaseOrderLine.update({
            where: { id: was.id },
            data: { description: it.d, code: it.code || null, qty: it.qty, unitCost: it.cost, receivedQty: got },
          });
          if (got > was.receivedQty) received.push({ d: it.d, delta: got - was.receivedQty, cost: it.cost });
        } else {
          await tx.purchaseOrderLine.create({
            data: { poId: row.id, description: it.d, code: it.code || null, qty: it.qty, unitCost: it.cost, receivedQty: got },
          });
          if (got > 0) received.push({ d: it.d, delta: got, cost: it.cost });
        }
      }
      const gone = row.lines.filter((l) => !keep.has(l.id)).map((l) => l.id);
      if (gone.length) await tx.purchaseOrderLine.deleteMany({ where: { id: { in: gone } } });
      await tx.purchaseOrder.update({
        where: { id: row.id },
        data: {
          supplier: String(body.sup || row.supplier).trim(),
          description: s.description,
          qty: s.qty,
          unitPrice: s.qty ? r2(s.net / s.qty) : 0,
          total: s.net,
          raisedBy: String(body.by || row.raisedBy),
          status,
          deliveryType: String(body.type || row.deliveryType),
          notes: body.notes ? String(body.notes) : null,
          queryReason: body.query?.why ? String(body.query.why) : null,
          fromApp: !!body.app,
          dataJson: omit(body, PO_COLS) as Prisma.InputJsonValue,
        },
      });
    });

    await this.jobCosts(row, status, received, actor);
    const fresh = await this.prisma.purchaseOrder.findUniqueOrThrow({ where: { id: row.id }, include: PO_INCLUDE });
    return this.jobPoView(fresh, await this.supplierAddresses());
  }

  /** Same rules as the job page: a cancelled order comes off the costs; items not costed when the order
      was raised go on as they arrive. */
  private async jobCosts(row: JobPoRow, status: string, received: { d: string; delta: number; cost: number }[], actor: string) {
    const jobId = row.jobId;
    const act = (message: string) =>
      this.prisma.jobActivity.create({ data: { jobId, actorName: actor, kind: 'po', message } });
    if (status === 'CANCELLED' && row.status !== 'CANCELLED') {
      await this.prisma.jobCostLine.deleteMany({ where: { poId: row.id } });
      await this.recomputeJobValue(jobId);
      await act(`${row.poNumber} cancelled and its items taken off the costs`);
      return;
    }
    if (!received.length) return;
    const lines = await this.prisma.jobCostLine.findMany({ where: { poId: row.id } });
    const costedAtRaise = lines.some((l) => !l.description.startsWith(`${row.poNumber}: `));
    if (!costedAtRaise) {
      const n = await this.prisma.jobCostLine.count({ where: { jobId } });
      for (const [i, r] of received.entries())
        await this.prisma.jobCostLine.create({
          data: {
            jobId,
            sortOrder: n + i,
            poId: row.id,
            kind: 'po',
            description: `${row.poNumber}: ${r.d}`,
            qty: r.delta,
            unitCost: r.cost,
            markupPct: 20,
            unitSell: r2(r.cost * 1.2),
            vatCode: 'std',
            addedBy: actor,
          },
        });
      await this.recomputeJobValue(jobId);
    }
    const total = received.reduce((a, r) => a + r.delta, 0);
    await act(`${row.poNumber}: ${total} item${total === 1 ? '' : 's'} received`);
  }

  private async recomputeJobValue(jobId: number) {
    const lines = await this.prisma.jobCostLine.findMany({ where: { jobId, billable: true } });
    const value = lines.reduce((sum, l) => sum + l.qty * l.unitSell, 0);
    await this.prisma.job.update({ where: { id: jobId }, data: { value: r2(value) } });
  }

  /* ---------- supplier invoices ---------- */

  private async invData(body: RegInv) {
    const no = String(body.po || '');
    const [jp, gp] = no
      ? await Promise.all([
          this.prisma.purchaseOrder.findUnique({ where: { poNumber: no }, select: { id: true, jobId: true } }),
          this.prisma.generalPurchaseOrder.findUnique({ where: { poNumber: no }, select: { id: true } }),
        ])
      : [null, null];
    let jobId = jp?.jobId ?? null;
    if (!jobId && body.job) {
      const j = await this.prisma.job.findUnique({ where: { jobNumber: Number(body.job) }, select: { id: true } });
      jobId = j?.id ?? null;
    }
    const amt = r2(Number(body.amt) || 0);
    const net = body.net != null && !Number.isNaN(Number(body.net)) ? r2(Number(body.net)) : r2(amt / 1.2);
    const vat = body.vat != null && !Number.isNaN(Number(body.vat)) ? r2(Number(body.vat)) : r2(amt - net);
    const st = String(body.st || 'To check');
    return {
      invoiceNumber: String(body.no || '').trim(),
      supplierName: String(body.sup || '').trim(),
      poId: jp?.id ?? null,
      generalPoId: gp?.id ?? null,
      jobId,
      netAmount: net,
      vatAmount: vat,
      totalAmount: amt,
      status: st,
      queryNote: body.why ? String(body.why) : null,
      dataJson: omit(body, INV_COLS) as Prisma.InputJsonValue,
    };
  }

  async createInvoice(body: RegInv) {
    if (!body?.no?.trim() || !body.sup?.trim()) throw new BadRequestException('Add the invoice number and supplier');
    const data = await this.invData(body);
    const row = await this.prisma.supplierInvoice.create({
      data: { ...data, fileDataUrl: null, ...(data.status === 'Paid' ? { paidAt: new Date() } : {}) },
      include: INV_INCLUDE,
    });
    return this.invView(row);
  }

  async saveInvoice(id: number, body: RegInv) {
    const was = await this.prisma.supplierInvoice.findUnique({ where: { id } });
    if (!was) throw new NotFoundException('Supplier invoice not found');
    const data = await this.invData(body);
    const row = await this.prisma.supplierInvoice.update({
      where: { id },
      data: { ...data, paidAt: data.status === 'Paid' ? (was.paidAt ?? new Date()) : null },
      include: INV_INCLUDE,
    });
    return this.invView(row);
  }

  async deleteInvoice(id: number) {
    await this.prisma.supplierInvoice.delete({ where: { id } });
    return { ok: true };
  }
}
