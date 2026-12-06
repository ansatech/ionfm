import { Injectable } from '@nestjs/common';
import { JobStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class JobsRepository {
  constructor(private readonly prisma: PrismaService) {}

  findAllNonQuote() {
    return this.prisma.job.findMany({
      where: { type: { not: 'QUOTE' } },
      include: {
        client: { select: { id: true, name: true } },
        site: { select: { id: true, name: true, postcode: true } },
        assignments: { include: { engineer: true } },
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
        activities: { orderBy: { createdAt: 'desc' } },
        materials: { orderBy: { createdAt: 'desc' } },
        purchaseOrders: { orderBy: { createdAt: 'desc' } },
        attachments: { orderBy: { createdAt: 'desc' } },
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
        activities: { orderBy: { createdAt: 'desc' } },
      },
    });
  }

  update(id: number, data: Prisma.JobUpdateInput) {
    return this.prisma.job.update({
      where: { id },
      data,
      include: {
        client: true,
        site: true,
        assignments: { include: { engineer: true } },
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

  createPurchaseOrder(data: {
    poNumber: string;
    jobId: number;
    supplier: string;
    description: string;
    qty: number;
    unitPrice: number;
    total: number;
    raisedBy: string;
  }) {
    return this.prisma.purchaseOrder.create({ data });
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

  deleteAttachment(id: number) {
    return this.prisma.jobAttachment.delete({ where: { id } });
  }
}
