import { Injectable } from '@nestjs/common';
import { JobStatus, Prisma } from '@prisma/client';
import { INVOICE_PARTS } from '../invoices/invoices.repository';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class JobsRepository {
  constructor(private readonly prisma: PrismaService) {}

  findAllNonQuote() {
    return this.prisma.job.findMany({
      where: { type: { not: 'QUOTE' } },
      include: {
        client: { select: { id: true, name: true } },
        site: { select: { id: true, name: true, postcode: true, address: true } },
        assignments: { include: { engineer: true } },
        visits: {
          include: {
            engineer: { select: { id: true, code: true, name: true, avatarColor: true } },
          },
          orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
        },
        _count: { select: { jobAssets: true, attachments: true } },
      },
      orderBy: { jobNumber: 'desc' },
    });
  }

  /** Every quote (a job of type QUOTE) with what the quotes list shows. */
  findAllQuotes() {
    return this.prisma.job.findMany({
      where: { type: 'QUOTE' },
      include: {
        client: { select: { id: true, name: true } },
        site: { select: { id: true, name: true, postcode: true } },
        assignments: { include: { engineer: { select: { id: true, code: true, name: true, avatarColor: true } } } },
        visits: {
          select: { id: true, date: true, startTime: true, endTime: true, outcome: true, engineerId: true },
          orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
        },
        costLines: { where: { billable: true }, select: { qty: true, unitSell: true } },
      },
      orderBy: { jobNumber: 'desc' },
    });
  }

  findByIdOrNumber(idOrNo: number) {
    return this.prisma.job.findFirst({
      where: { OR: [{ id: idOrNo }, { jobNumber: idOrNo }] },
      include: {
        client: true,
        site: true,
        assignments: { include: { engineer: true } },
        visits: {
          include: { engineer: true },
          orderBy: [{ date: 'asc' }, { startTime: 'asc' }, { id: 'asc' }],
        },
        jobAssets: {
          include: {
            asset: true,
            assignedEngineer: { select: { id: true, code: true, name: true, avatarColor: true } },
          },
          orderBy: { id: 'asc' },
        },
        costLines: { orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] },
        activities: { orderBy: { createdAt: 'desc' } },
        materials: { orderBy: { createdAt: 'desc' } },
        purchaseOrders: {
          include: { lines: { orderBy: { id: 'asc' } } },
          orderBy: { createdAt: 'desc' },
        },
        invoices: {
          include: INVOICE_PARTS,
          orderBy: { createdAt: 'desc' },
        },
        attachments: { orderBy: { createdAt: 'desc' } },
      },
    });
  }

  findAllClientsAndSitesForParser() {
    return this.prisma.client.findMany({
      select: {
        id: true,
        name: true,
        accountRef: true,
        sites: { select: { id: true, name: true, postcode: true, address: true } },
      },
    });
  }

  async getMaxJobNumber(): Promise<number> {
    const agg = await this.prisma.job.aggregate({ _max: { jobNumber: true } });
    return agg._max.jobNumber || 4100;
  }

  create(data: Prisma.JobCreateInput) {
    return this.prisma.job.create({
      data,
      include: {
        client: true,
        site: true,
        assignments: { include: { engineer: true } },
        visits: { include: { engineer: true } },
        jobAssets: { include: { asset: true } },
        activities: { orderBy: { createdAt: 'desc' } },
      },
    });
  }

  findSiteClient(siteId: number) {
    return this.prisma.site.findUnique({ where: { id: siteId }, select: { id: true, clientId: true } });
  }

  update(id: number, data: Prisma.JobUpdateInput) {
    return this.prisma.job.update({
      where: { id },
      data,
      include: {
        client: true,
        site: true,
        assignments: { include: { engineer: true } },
        visits: { include: { engineer: true }, orderBy: [{ date: 'asc' }, { startTime: 'asc' }] },
        jobAssets: { include: { asset: true, assignedEngineer: true } },
        costLines: { orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] },
        activities: { orderBy: { createdAt: 'desc' } },
      },
    });
  }

  async replaceAssignments(jobId: number, engineerIds: number[]) {
    await this.prisma.jobAssignment.deleteMany({ where: { jobId } });
    if (engineerIds.length > 0) {
      await this.prisma.jobAssignment.createMany({
        data: engineerIds.map((engineerId) => ({ jobId, engineerId })),
      });
    }
  }

  async ensureAssignment(jobId: number, engineerId: number) {
    const existing = await this.prisma.jobAssignment.findUnique({
      where: { jobId_engineerId: { jobId, engineerId } },
    });
    if (!existing) {
      await this.prisma.jobAssignment.create({ data: { jobId, engineerId } });
    }
  }

  bulkUpdateStatus(jobIds: number[], status: JobStatus, subStatus: string | null, completedAt?: Date) {
    return this.prisma.job.updateMany({
      where: { id: { in: jobIds } },
      data: {
        status,
        subStatus,
        ...(completedAt ? { completedAt } : {}),
      },
    });
  }

  /**
   * Makes a job from an accepted quote in one transaction: the job with copies of the quote's cost
   * lines, assets and documents, then the quote marked accepted and linked to it.
   */
  convertQuote(
    quoteId: number,
    job: Prisma.JobCreateInput,
    quotePatch: Prisma.JobUpdateInput,
    quoteActivity: { actorName: string; message: string },
  ) {
    return this.prisma.$transaction(async (tx) => {
      const quote = await tx.job.findUniqueOrThrow({
        where: { id: quoteId },
        include: { costLines: true, attachments: true, jobAssets: true },
      });
      const made = await tx.job.create({
        data: {
          ...job,
          costLines: {
            create: quote.costLines.map((l) => ({
              sortOrder: l.sortOrder,
              kind: l.kind,
              description: l.description,
              qty: l.qty,
              unitCost: l.unitCost,
              markupPct: l.markupPct,
              unitSell: l.unitSell,
              vatCode: l.vatCode,
              stockItemId: l.stockItemId,
              engineerId: l.engineerId,
              tbc: l.tbc,
              billable: l.billable,
              addedBy: l.addedBy,
            })),
          },
          attachments: {
            create: quote.attachments.map((a) => ({
              kind: a.kind,
              filename: a.filename,
              mimeType: a.mimeType,
              dataUrl: a.dataUrl,
              uploadedBy: a.uploadedBy,
            })),
          },
          jobAssets: { create: quote.jobAssets.map((a) => ({ assetId: a.assetId })) },
        },
      });
      await tx.job.update({ where: { id: quoteId }, data: { ...quotePatch, convertedJobNo: made.jobNumber } });
      await tx.jobActivity.create({
        data: { jobId: quoteId, actorName: quoteActivity.actorName, kind: 'status', message: quoteActivity.message.replace('{job}', String(made.jobNumber)) },
      });
      return made;
    });
  }

  createActivity(jobId: number, actorName: string, kind: string, message: string) {
    return this.prisma.jobActivity.create({
      data: { jobId, actorName, kind, message },
    });
  }

  createActivitiesMany(entries: { jobId: number; actorName: string; kind: string; message: string }[]) {
    return this.prisma.jobActivity.createMany({ data: entries });
  }

  createMaterial(data: {
    jobId: number;
    name: string;
    qty: number;
    unitPrice: number;
    source: string;
    addedBy: string;
  }) {
    return this.prisma.jobMaterial.create({ data });
  }

  async getPurchaseOrderCount(): Promise<number> {
    return this.prisma.purchaseOrder.count();
  }

  /** PO-1051, PO-1052, … skipping numbers already used (a count alone repeats after a delete). */
  async nextPurchaseOrderNumber(): Promise<string> {
    // Orders not for a job share the sequence (GeneralPurchaseOrder, see PoRegisterService.nextNumber).
    let n = 1050 + (await this.prisma.purchaseOrder.count()) + (await this.prisma.generalPurchaseOrder.count()) + 1;
    while (
      (await this.prisma.purchaseOrder.findUnique({ where: { poNumber: `PO-${n}` }, select: { id: true } })) ||
      (await this.prisma.generalPurchaseOrder.findUnique({ where: { poNumber: `PO-${n}` }, select: { id: true } }))
    )
      n++;
    return `PO-${n}`;
  }

  createPurchaseOrder(data: Prisma.PurchaseOrderCreateInput) {
    return this.prisma.purchaseOrder.create({
      data,
      include: { lines: { orderBy: { id: 'asc' } } },
    });
  }

  createAttachment(data: {
    jobId: number;
    kind: string;
    filename: string;
    mimeType: string;
    dataUrl: string;
    uploadedBy: string;
  }) {
    return this.prisma.jobAttachment.create({ data });
  }

  findAttachment(id: number) {
    return this.prisma.jobAttachment.findUnique({ where: { id }, select: { id: true, jobId: true, filename: true } });
  }

  updateAttachment(id: number, data: Prisma.JobAttachmentUpdateInput) {
    return this.prisma.jobAttachment.update({ where: { id }, data });
  }

  deleteAttachment(id: number) {
    return this.prisma.jobAttachment.delete({ where: { id } });
  }

  /** Visits and absences between two dates (YYYY-MM-DD, inclusive) for the schedule diary. */
  scheduleRange(from: string, to: string) {
    return Promise.all([
      this.prisma.jobVisit.findMany({
        where: { date: { gte: from, lte: to }, job: { status: { not: 'ARCHIVED' } } },
        orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
        select: {
          id: true,
          engineerId: true,
          date: true,
          startTime: true,
          endTime: true,
          outcome: true,
          isReturn: true,
          locked: true,
          scheduleNote: true,
          job: {
            select: {
              id: true,
              jobNumber: true,
              type: true,
              name: true,
              status: true,
              subStatus: true,
              ramsRequired: true,
              ramsSent: true,
              client: { select: { id: true, name: true } },
              site: { select: { id: true, name: true, postcode: true, address: true } },
            },
          },
        },
      }),
      this.prisma.engineerAbsence.findMany({
        where: { date: { gte: from, lte: to } },
        orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
      }),
    ]);
  }

  listVisits(where: Prisma.JobVisitWhereInput) {
    return this.prisma.jobVisit.findMany({
      where,
      include: {
        engineer: true,
        job: {
          include: {
            client: true,
            site: true,
            assignments: { include: { engineer: true } },
            visits: {
              include: {
                engineer: { select: { id: true, code: true, name: true, avatarColor: true } },
              },
            },
            jobAssets: { include: { asset: true, assignedEngineer: true } },
            costLines: { orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] },
            materials: { orderBy: { createdAt: 'desc' } },
            purchaseOrders: {
              include: { lines: { orderBy: { id: 'asc' } } },
              orderBy: { createdAt: 'desc' },
            },
            attachments: { orderBy: { createdAt: 'desc' } },
          },
        },
      },
      orderBy: [{ date: 'asc' }, { startTime: 'asc' }, { id: 'asc' }],
    });
  }

  /** An engineer's absences on one day, with their name for messages. */
  absencesOn(engineerId: number, date: string) {
    return this.prisma.engineerAbsence.findMany({
      where: { engineerId, date },
      include: { engineer: { select: { name: true } } },
    });
  }

  findVisitsByIds(ids: number[]) {
    return this.prisma.jobVisit.findMany({
      where: { id: { in: ids } },
      include: { engineer: { select: { id: true, name: true } }, job: { select: { id: true, status: true } } },
    });
  }

  /** Apply several visit moves in one transaction. */
  moveVisits(moves: { id: number; data: Prisma.JobVisitUncheckedUpdateInput }[]) {
    return this.prisma.$transaction(moves.map((m) => this.prisma.jobVisit.update({ where: { id: m.id }, data: m.data })));
  }

  findVisitById(id: number) {
    return this.prisma.jobVisit.findUnique({
      where: { id },
      include: { engineer: true, job: true },
    });
  }

  createVisit(data: Prisma.JobVisitUncheckedCreateInput) {
    return this.prisma.jobVisit.create({
      data,
      include: { engineer: true },
    });
  }

  updateVisit(id: number, data: Prisma.JobVisitUncheckedUpdateInput) {
    return this.prisma.jobVisit.update({
      where: { id },
      data,
      include: { engineer: true },
    });
  }

  deleteVisit(id: number) {
    return this.prisma.jobVisit.delete({ where: { id } });
  }

  /** The next booked visit (earliest date and start), if any; and whether the job has visits at all. */
  async visitScheduleInfo(jobId: number) {
    const [next, total] = await Promise.all([
      this.prisma.jobVisit.findFirst({
        where: { jobId, outcome: 'Booked' },
        orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
        select: { date: true, startTime: true },
      }),
      this.prisma.jobVisit.count({ where: { jobId } }),
    ]);
    return { next, total };
  }

  listCostLines(jobId: number) {
    return this.prisma.jobCostLine.findMany({
      where: { jobId },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    });
  }

  findCostLineById(id: number) {
    return this.prisma.jobCostLine.findUnique({ where: { id } });
  }

  createCostLine(data: Prisma.JobCostLineUncheckedCreateInput) {
    return this.prisma.jobCostLine.create({ data });
  }

  updateCostLine(id: number, data: Prisma.JobCostLineUncheckedUpdateInput) {
    return this.prisma.jobCostLine.update({ where: { id }, data });
  }

  deleteCostLine(id: number) {
    return this.prisma.jobCostLine.delete({ where: { id } });
  }

  deleteJob(id: number) {
    return this.prisma.job.delete({ where: { id } });
  }

  async reorderCostLines(jobId: number, lineIds: number[]) {
    await Promise.all(
      lineIds.map((id, idx) =>
        this.prisma.jobCostLine.updateMany({
          where: { id, jobId },
          data: { sortOrder: idx },
        }),
      ),
    );
  }

  async adjustStockDelta(stockItemId: number, delta: number, reason: string, actorName: string) {
    const item = await this.prisma.stockItem.findUnique({ where: { id: stockItemId } });
    if (!item) return null;
    const nextQty = Math.max(0, item.qty + delta);
    await this.prisma.stockItem.update({
      where: { id: stockItemId },
      data: { qty: nextQty },
    });
    await this.prisma.stockMovement.create({
      data: { stockItemId, delta, reason, actorName },
    });
    return item;
  }

  async syncJobAssets(jobId: number, assetIds: number[]) {
    const existing = await this.prisma.jobAsset.findMany({ where: { jobId } });
    const existingIds = new Set(existing.map((e) => e.assetId));
    const desired = new Set(assetIds);

    const toCreate = assetIds.filter((aid) => !existingIds.has(aid));
    const toRemove = existing
      .filter((e) => !desired.has(e.assetId) && e.formStatus === 'TODO')
      .map((e) => e.id);

    if (toRemove.length) {
      await this.prisma.jobAsset.deleteMany({ where: { id: { in: toRemove } } });
    }
    if (toCreate.length) {
      await this.prisma.jobAsset.createMany({
        data: toCreate.map((assetId) => ({ jobId, assetId })),
        skipDuplicates: true,
      });
    }
    return this.prisma.jobAsset.findMany({
      where: { jobId },
      include: { asset: true, assignedEngineer: true },
      orderBy: { id: 'asc' },
    });
  }

  findJobAsset(jobId: number, assetIdOrRowId: number) {
    return this.prisma.jobAsset.findFirst({
      where: {
        jobId,
        OR: [{ id: assetIdOrRowId }, { assetId: assetIdOrRowId }],
      },
      include: { asset: true },
    });
  }

  updateJobAsset(id: number, data: Prisma.JobAssetUncheckedUpdateInput) {
    return this.prisma.jobAsset.update({
      where: { id },
      data,
      include: { asset: true, assignedEngineer: true },
    });
  }

  updateSiteAssetStatus(assetId: number, data: Prisma.SiteAssetUpdateInput) {
    return this.prisma.siteAsset.update({ where: { id: assetId }, data });
  }
}
