import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, Supplier } from '@prisma/client';
import { formatError } from '../../common/validation';
import { PrismaService } from '../../prisma/prisma.service';

/* The suppliers pages work on the prototype's shape of a supplier: the record, its contacts and documents
   (RecordContact / RecordDocument with entityType 'supplier', as /api/records serves them) and its
   catalogue (catalogueJson: { code, name, unitCost }[]). */

type Obj = Record<string, unknown>;
export type RegContact = { id?: number; name?: string; role?: string; email?: string; phone?: string; fn?: string[]; main?: string[] };
export type RegDoc = { id?: number; name?: string; at?: string; exp?: string; eng?: boolean | null; url?: string };
export type RegItem = { code?: string; d?: string; cost?: number };
export type RegSupplier = {
  name?: string;
  acc?: string;
  email?: string;
  phone?: string;
  branch?: string;
  terms?: string;
  contacts?: RegContact[];
  items?: RegItem[];
  x?: {
    vat?: string;
    co?: string;
    web?: string;
    limit?: number | string;
    minOrder?: number | string;
    bank?: string;
    sort?: string;
    accno?: string;
    notes?: string;
    archived?: boolean;
    docs?: RegDoc[];
  };
};

const ENTITY = 'supplier';
const str = (v: unknown) => (v == null ? '' : String(v));
const opt = (v: unknown) => (v == null || String(v).trim() === '' ? null : String(v).trim());
const strs = (v: unknown) => (Array.isArray(v) ? v.map(String) : []);

@Injectable()
export class SupplierRegisterService {
  constructor(private readonly prisma: PrismaService) {}

  private view(
    s: Supplier,
    contacts: Prisma.RecordContactGetPayload<object>[],
    docs: { id: number; name: string; createdAt: Date; expiresAt: Date | null; visibleToEngineers: boolean; hasFile: boolean }[],
  ) {
    const cat = Array.isArray(s.catalogueJson) ? (s.catalogueJson as Obj[]) : [];
    return {
      id: s.id,
      name: s.name,
      acc: s.accountCode || '',
      email: s.email || '',
      phone: s.phone || '',
      branch: s.address || '',
      terms: s.paymentTerms || '',
      contacts: contacts.map((c) => {
        const main = c.mainForJson && typeof c.mainForJson === 'object' ? (c.mainForJson as Record<string, boolean>) : {};
        return {
          id: c.id,
          name: c.name,
          role: c.role || '',
          email: c.email || '',
          phone: c.phone || '',
          fn: strs(c.functionsJson),
          main: Object.keys(main).filter((k) => main[k]),
        };
      }),
      items: cat.map((i) => ({ code: str(i.code), d: str(i.name ?? i.d), cost: Number(i.unitCost ?? i.cost) || 0 })),
      x: {
        vat: s.vatNumber || '',
        co: s.companyNumber || '',
        web: s.website || '',
        limit: s.creditLimit,
        minOrder: s.minOrder || '',
        bank: s.bankName || '',
        sort: s.sortCode || '',
        accno: s.bankAccountNo || '',
        notes: s.notes || '',
        archived: s.archived,
        docs: docs.map((d) => ({
          id: d.id,
          name: d.name,
          at: d.createdAt.toISOString(),
          exp: d.expiresAt ? d.expiresAt.toISOString().slice(0, 10) : '',
          eng: d.visibleToEngineers,
          file: d.hasFile,
        })),
      },
    };
  }

  private docsOf(ids: number[]) {
    return this.prisma.$queryRaw<
      { id: number; entityId: number; name: string; createdAt: Date; expiresAt: Date | null; visibleToEngineers: boolean; hasFile: boolean }[]
    >`SELECT "id", "entityId", "name", "createdAt", "expiresAt", "visibleToEngineers", ("dataUrl" IS NOT NULL) AS "hasFile"
      FROM "RecordDocument" WHERE "entityType" = ${ENTITY} AND "entityId" = ANY(${ids}) ORDER BY "id" ASC`;
  }

  /** Every supplier with its contacts, documents (without the files) and catalogue. */
  async list() {
    const sups = await this.prisma.supplier.findMany({ orderBy: { name: 'asc' } });
    const ids = sups.map((s) => s.id);
    const [contacts, docs] = await Promise.all([
      this.prisma.recordContact.findMany({ where: { entityType: ENTITY, entityId: { in: ids } }, orderBy: { id: 'asc' } }),
      this.docsOf(ids),
    ]);
    return sups.map((s) =>
      this.view(
        s,
        contacts.filter((c) => c.entityId === s.id),
        docs.filter((d) => d.entityId === s.id),
      ),
    );
  }

  async one(id: number) {
    const s = await this.prisma.supplier.findUnique({ where: { id } });
    if (!s) throw new NotFoundException('Supplier not found');
    const [contacts, docs] = await Promise.all([
      this.prisma.recordContact.findMany({ where: { entityType: ENTITY, entityId: id }, orderBy: { id: 'asc' } }),
      this.docsOf([id]),
    ]);
    return this.view(s, contacts, docs);
  }

  /** Add a supplier by name. */
  async create(body: RegSupplier, actor: string) {
    const name = str(body.name).trim();
    if (!name) throw new BadRequestException('Add the supplier name');
    const s = await this.prisma.supplier.create({ data: { name } });
    return this.save(s.id, body, actor);
  }

  /** Save the supplier as the page has it: details, contacts, documents and catalogue. */
  async save(id: number, body: RegSupplier, actor: string) {
    const s = await this.prisma.supplier.findUnique({ where: { id } });
    if (!s) throw new NotFoundException('Supplier not found');
    const x = body.x ?? {};
    const bad = [
      formatError('Email', 'email', body.email),
      formatError('Phone', 'phone', body.phone),
      formatError('VAT number', 'vatNo', x.vat),
      formatError('Company number', 'companyNo', x.co),
      formatError('Website', 'url', x.web),
      formatError('Sort code', 'sortCode', x.sort),
      formatError('Account number', 'accountNo', x.accno),
      x.limit != null && String(x.limit).trim() !== '' && !(Number(x.limit) >= 0) ? 'Credit limit must be an amount, like 120.50' : null,
      ...(body.contacts ?? []).flatMap((c) => [
        formatError('Contact email', 'email', c.email),
        formatError('Contact phone', 'phone', c.phone),
      ]),
    ].find(Boolean);
    if (bad) throw new BadRequestException(bad);
    const name = str(body.name).trim() || s.name;
    if (name !== s.name) {
      const clash = await this.prisma.supplier.findUnique({ where: { name } });
      if (clash) throw new BadRequestException(`There is already a supplier called ${name}`);
    }
    const limit = Number(x.limit);
    await this.prisma.$transaction(async (tx) => {
      await tx.supplier.update({
        where: { id },
        data: {
          name,
          accountCode: opt(body.acc),
          email: opt(body.email),
          phone: opt(body.phone),
          address: opt(body.branch),
          paymentTerms: str(body.terms).trim() || '30 days',
          vatNumber: opt(x.vat),
          companyNumber: opt(x.co),
          website: opt(x.web),
          creditLimit: Number.isFinite(limit) ? limit : 0,
          minOrder: opt(x.minOrder),
          bankName: opt(x.bank),
          sortCode: opt(x.sort),
          bankAccountNo: opt(x.accno),
          notes: opt(x.notes),
          archived: !!x.archived,
          catalogueJson: (body.items ?? []).map((i) => ({
            code: str(i.code),
            name: str(i.d),
            unitCost: Number(i.cost) || 0,
          })) as Prisma.InputJsonValue,
        },
      });
      // A renamed supplier keeps its orders and invoices.
      if (name !== s.name) {
        await tx.purchaseOrder.updateMany({ where: { supplier: s.name }, data: { supplier: name } });
        await tx.generalPurchaseOrder.updateMany({ where: { supplier: s.name }, data: { supplier: name } });
        await tx.supplierInvoice.updateMany({ where: { supplierName: s.name }, data: { supplierName: name } });
      }

      // Contacts
      const had = await tx.recordContact.findMany({ where: { entityType: ENTITY, entityId: id }, select: { id: true } });
      const keep = new Set<number>();
      for (const c of body.contacts ?? []) {
        const data = {
          name: str(c.name),
          role: opt(c.role),
          email: opt(c.email),
          phone: opt(c.phone),
          functionsJson: strs(c.fn) as Prisma.InputJsonValue,
          mainForJson: Object.fromEntries(strs(c.main).map((m) => [m, true])) as Prisma.InputJsonValue,
        };
        if (c.id && had.some((h) => h.id === c.id)) {
          keep.add(c.id);
          await tx.recordContact.update({ where: { id: c.id }, data });
        } else await tx.recordContact.create({ data: { ...data, entityType: ENTITY, entityId: id } });
      }
      const goneC = had.filter((h) => !keep.has(h.id)).map((h) => h.id);
      if (goneC.length) await tx.recordContact.deleteMany({ where: { id: { in: goneC } } });

      // Documents: the file is sent once, when the document is added.
      const hadD = await tx.recordDocument.findMany({ where: { entityType: ENTITY, entityId: id }, select: { id: true } });
      const keepD = new Set<number>();
      for (const d of x.docs ?? []) {
        const data = {
          name: str(d.name) || 'Document',
          expiresAt: d.exp ? new Date(d.exp) : null,
          visibleToEngineers: !!d.eng,
        };
        if (d.id && hadD.some((h) => h.id === d.id)) {
          keepD.add(d.id);
          await tx.recordDocument.update({ where: { id: d.id }, data });
        } else
          await tx.recordDocument.create({
            data: {
              ...data,
              entityType: ENTITY,
              entityId: id,
              category: 'doc',
              dataUrl: d.url && d.url.startsWith('data:') ? d.url : null,
              mimeType: d.url?.startsWith('data:') ? d.url.slice(5, d.url.indexOf(';')) || null : null,
              uploadedBy: actor || 'Office',
            },
          });
      }
      const goneD = hadD.filter((h) => !keepD.has(h.id)).map((h) => h.id);
      if (goneD.length) await tx.recordDocument.deleteMany({ where: { id: { in: goneD } } });
    });
    return this.one(id);
  }

  /** A supplier with no orders or invoices can be deleted, with its contacts and documents. */
  async remove(id: number) {
    const s = await this.prisma.supplier.findUnique({ where: { id } });
    if (!s) throw new NotFoundException('Supplier not found');
    const used =
      (await this.prisma.purchaseOrder.count({ where: { supplier: s.name } })) +
      (await this.prisma.generalPurchaseOrder.count({ where: { supplier: s.name } })) +
      (await this.prisma.supplierInvoice.count({ where: { supplierName: s.name } }));
    if (used) throw new BadRequestException(`${s.name} has orders or invoices, so it can only be archived`);
    await this.prisma.$transaction([
      this.prisma.recordContact.deleteMany({ where: { entityType: ENTITY, entityId: id } }),
      this.prisma.recordDocument.deleteMany({ where: { entityType: ENTITY, entityId: id } }),
      this.prisma.supplier.delete({ where: { id } }),
    ]);
    return { ok: true };
  }
}
