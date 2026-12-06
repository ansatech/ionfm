import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { JobStatus, Prisma } from '@prisma/client';
import { BulkStatusDto } from './dto/bulk-status.dto';
import { CreateJobDto } from './dto/create-job.dto';
import { JobQueryDto } from './dto/job-query.dto';
import { AddAttachmentDto } from './dto/add-attachment.dto';
import { AddMaterialDto } from './dto/add-material.dto';
import { RaisePoDto } from './dto/raise-po.dto';
import { UpdateJobDto } from './dto/update-job.dto';
import { JobsRepository } from './jobs.repository';

const OPEN_STATUSES: JobStatus[] = ['NEW', 'ALLOCATED', 'PROGRESS', 'PARTS'];

@Injectable()
export class JobsService {
  constructor(private readonly repo: JobsRepository) {}

  async list(query: JobQueryDto) {
    const now = new Date();
    const allJobs = await this.repo.findAllNonQuote();

    const counts = Object.values(JobStatus).reduce<Record<string, number>>((acc, s) => {
      acc[s] = allJobs.filter((j) => j.status === s).length;
      return acc;
    }, {});
    counts.ALL = allJobs.filter((j) => j.status !== 'ARCHIVED').length;

    const attention = {
      overdue: allJobs.filter((j) => OPEN_STATUSES.includes(j.status) && j.targetAt && j.targetAt < now).length,
      rams: allJobs.filter((j) => OPEN_STATUSES.includes(j.status) && j.ramsRequired && !j.ramsSent).length,
      awaitingPo: allJobs.filter((j) => OPEN_STATUSES.includes(j.status) && j.awaitingPo).length,
      unassigned: allJobs.filter((j) => OPEN_STATUSES.includes(j.status) && j.assignments.length === 0).length,
    };

    const q = (query.q || '').trim().toLowerCase();
    let items = allJobs.filter((j) => {
      if (query.attn) {
        if (!OPEN_STATUSES.includes(j.status)) return false;
        if (query.attn === 'overdue' && !(j.targetAt && j.targetAt < now)) return false;
        if (query.attn === 'rams' && !(j.ramsRequired && !j.ramsSent)) return false;
        if (query.attn === 'po' && !j.awaitingPo) return false;
        if (query.attn === 'unassigned' && j.assignments.length > 0) return false;
      } else if (!query.status || query.status === 'ALL') {
        if (j.status === 'ARCHIVED' && !q) return false;
      } else {
        if (j.status !== query.status) return false;
      }

      if (query.subStatus && j.subStatus !== query.subStatus) return false;
      if (query.type && query.type !== 'ALL' && j.type !== query.type) return false;
      if (query.clientId && j.clientId !== Number(query.clientId)) return false;
      if (query.engineerId) {
        if (query.engineerId === 'none') {
          if (j.assignments.length > 0) return false;
        } else {
          const eid = Number(query.engineerId);
          if (!j.assignments.some((a) => a.engineerId === eid)) return false;
        }
      }
      if (q) {
        const hay = `${j.jobNumber} job-${j.jobNumber} ${j.name} ${j.category} ${j.orderRef || ''} ${j.client.name} ${j.site.name} ${j.description || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const dir = query.dir === 'asc' ? 1 : -1;
    const sortKey = query.sort || 'jobNumber';
    items = items.sort((a, b) => {
      let va: number | string = a.jobNumber;
      let vb: number | string = b.jobNumber;
      if (sortKey === 'value') {
        va = a.value || 0;
        vb = b.value || 0;
      } else if (sortKey === 'priority') {
        va = a.priority;
        vb = b.priority;
      } else if (sortKey === 'targetAt') {
        va = a.targetAt ? a.targetAt.getTime() : Number.MAX_SAFE_INTEGER;
        vb = b.targetAt ? b.targetAt.getTime() : Number.MAX_SAFE_INTEGER;
      } else if (sortKey === 'client') {
        va = a.client.name;
        vb = b.client.name;
      } else if (sortKey === 'status') {
        va = a.status;
        vb = b.status;
      }
      if (va < vb) return -1 * dir;
      if (va > vb) return 1 * dir;
      return 0;
    });

    return { items, counts, attention };
  }

  async get(idOrNo: number) {
    const job = await this.repo.findByIdOrNumber(idOrNo);
    if (!job) throw new NotFoundException('Job not found');
    return job;
  }

  async create(dto: CreateJobDto, actorName: string) {
    const nextNo = (await this.repo.getMaxJobNumber()) + 1;
    const engIds = dto.engineerIds || [];
    const initialStatus: JobStatus =
      dto.status || (engIds.length > 0 && !dto.awaitingPo ? 'ALLOCATED' : 'NEW');

    return this.repo.create({
      jobNumber: nextNo,
      type: dto.type,
      name: dto.name,
      description: dto.description,
      category: dto.category,
      client: { connect: { id: dto.clientId } },
      site: { connect: { id: dto.siteId } },
      orderRef: dto.orderRef,
      priority: dto.priority,
      clientPriority: dto.clientPriority,
      status: initialStatus,
      subStatus: dto.subStatus || null,
      value: dto.value ?? 0,
      targetAt: dto.targetAt ? new Date(dto.targetAt) : null,
      scheduledAt: dto.scheduledAt ? new Date(dto.scheduledAt) : null,
      awaitingPo: dto.awaitingPo ?? false,
      ramsRequired: dto.ramsRequired ?? false,
      ramsSent: dto.ramsSent ?? false,
      assignments: engIds.length
        ? { create: engIds.map((engineerId) => ({ engineerId })) }
        : undefined,
      activities: {
        create: {
          actorName,
          kind: 'created',
          message: `Job ${nextNo} created (${dto.category})`,
        },
      },
    });
  }

  async update(idOrNo: number, dto: UpdateJobDto, actorName: string) {
    const existing = await this.get(idOrNo);
    const { engineerIds, targetAt, scheduledAt, ...rest } = dto;
    const data: Prisma.JobUpdateInput = { ...rest };

    if (targetAt !== undefined) data.targetAt = targetAt ? new Date(targetAt) : null;
    if (scheduledAt !== undefined) data.scheduledAt = scheduledAt ? new Date(scheduledAt) : null;
    if (dto.status && !OPEN_STATUSES.includes(dto.status) && !existing.completedAt) {
      data.completedAt = new Date();
    }

    const activityMessages: string[] = [];
    if (dto.status && (dto.status !== existing.status || dto.subStatus !== existing.subStatus)) {
      activityMessages.push(
        `Status changed to ${dto.status}${dto.subStatus ? ` (${dto.subStatus})` : ''}`,
      );
    }

    if (engineerIds !== undefined) {
      await this.repo.replaceAssignments(existing.id, engineerIds);
      activityMessages.push(`Updated engineer assignments (${engineerIds.length} assigned)`);
    }

    const updated = await this.repo.update(existing.id, data);

    for (const message of activityMessages) {
      await this.repo.createActivity(existing.id, actorName, 'status', message);
    }

    return activityMessages.length > 0 ? this.get(existing.id) : updated;
  }

  async bulkStatus(dto: BulkStatusDto, actorName: string) {
    if (!dto.jobIds.length) throw new BadRequestException('No job IDs provided');
    const completedAt = !OPEN_STATUSES.includes(dto.status) ? new Date() : undefined;
    await this.repo.bulkUpdateStatus(dto.jobIds, dto.status, dto.subStatus ?? null, completedAt);
    await this.repo.createActivitiesMany(
      dto.jobIds.map((jobId) => ({
        jobId,
        actorName,
        kind: 'status',
        message: `Bulk status update to ${dto.status}${dto.subStatus ? ` (${dto.subStatus})` : ''}`,
      })),
    );
    return { updated: dto.jobIds.length };
  }

  async addActivity(idOrNo: number, message: string, actorName: string) {
    const existing = await this.get(idOrNo);
    return this.repo.createActivity(existing.id, actorName, 'note', message);
  }

  async addMaterial(idOrNo: number, dto: AddMaterialDto, actorName: string) {
    const existing = await this.get(idOrNo);
    const mat = await this.repo.createMaterial({
      jobId: existing.id,
      name: dto.name.trim(),
      qty: dto.qty,
      unitPrice: dto.unitPrice,
      source: dto.source || 'other',
      addedBy: actorName,
    });
    await this.repo.createActivity(
      existing.id,
      actorName,
      'material',
      `Added ${dto.qty}× ${dto.name.trim()} (£${(dto.qty * dto.unitPrice).toFixed(2)})`,
    );
    return mat;
  }

  async raisePo(idOrNo: number, dto: RaisePoDto, actorName: string) {
    const existing = await this.get(idOrNo);
    const count = await this.repo.getPurchaseOrderCount();
    const poNumber = `PO-${1050 + count + 1}`;
    const total = dto.qty * dto.unitPrice;
    const po = await this.repo.createPurchaseOrder({
      poNumber,
      jobId: existing.id,
      supplier: dto.supplier.trim(),
      description: dto.description.trim(),
      qty: dto.qty,
      unitPrice: dto.unitPrice,
      total,
      raisedBy: actorName,
    });
    await this.repo.createActivity(
      existing.id,
      actorName,
      'po',
      `Raised ${poNumber} with ${dto.supplier.trim()} (£${total.toFixed(2)})`,
    );
    return po;
  }

  async addAttachment(idOrNo: number, dto: AddAttachmentDto, actorName: string) {
    const existing = await this.get(idOrNo);
    const kind = dto.kind || 'photo';
    const att = await this.repo.createAttachment({
      jobId: existing.id,
      kind,
      filename: dto.filename.trim(),
      mimeType: dto.mimeType || 'image/png',
      dataUrl: dto.dataUrl,
      uploadedBy: actorName,
    });
    if (kind === 'customer_sig') {
      await this.repo.update(existing.id, { customerSigned: true });
    } else if (kind === 'engineer_sig') {
      await this.repo.update(existing.id, { engineerSigned: true });
    }
    await this.repo.createActivity(
      existing.id,
      actorName,
      'attachment',
      `Uploaded ${kind}: ${dto.filename.trim()}`,
    );
    return att;
  }

  async deleteAttachment(idOrNo: number, attachmentId: number) {
    await this.get(idOrNo);
    await this.repo.deleteAttachment(attachmentId);
    return { ok: true };
  }
}
