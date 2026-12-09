import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { JobStatus, JobType, Prisma } from '@prisma/client';
import { AddAttachmentDto, UpdateAttachmentDto } from './dto/add-attachment.dto';
import { AddMaterialDto } from './dto/add-material.dto';
import { BulkStatusDto } from './dto/bulk-status.dto';
import { CreateCostLineDto, UpdateCostLineDto } from './dto/cost-line.dto';
import { CreateJobDto } from './dto/create-job.dto';
import { UpdateJobAssetDto } from './dto/job-asset.dto';
import { JobQueryDto } from './dto/job-query.dto';
import { RaisePoDto } from './dto/raise-po.dto';
import { UpdateJobDto } from './dto/update-job.dto';
import { QuoteAcceptDto, QuoteChaseDto, QuoteSentDto } from './dto/quote.dto';
import { CreateVisitDto, MoveVisitsDto, UpdateVisitDto } from './dto/visit.dto';
import { JobsRepository } from './jobs.repository';

const OPEN_STATUSES: JobStatus[] = ['NEW', 'ALLOCATED', 'PROGRESS', 'PARTS'];

const CATEGORY_KEYWORDS: [RegExp, string][] = [
  [/fire\s*alarm|smoke\s*detector|heat\s*detector|mcp|sounder|fire\s*panel|apollo|hochiki|kentec/i, 'Fire alarm'],
  [/emergency\s*light|emg\s*light|bulkhead|exit\s*sign|3[\s-]*hour\s*test/i, 'Emergency lighting'],
  [/extinguisher|co2|foam|water\s*jet|powder/i, 'Fire extinguishers'],
  [/fire\s*door|intumescent|closer/i, 'Fire doors'],
  [/roller\s*shutter|shutter/i, 'Roller shutters'],
  [/industrial\s*door|sectional\s*door|loading\s*bay/i, 'Industrial doors'],
  [/gate|barrier|bollard|intercom/i, 'Automatic gates'],
  [/power[\s-]*operated|auto[\s-]*door|sliding\s*door|swing\s*door|en\s*16005/i, 'Power-operated doors'],
  [/intruder|pir|alarm\s*panel|texecom|galaxy|redcare/i, 'Intruder alarm'],
  [/cctv|camera|nvr|dvr|hikvision|dahua/i, 'CCTV'],
  [/access\s*control|paxton|fob|maglock|card\s*reader/i, 'Access control'],
  [/pat\s*test|portable\s*appliance/i, 'PAT testing'],
  [/aov|smoke\s*vent/i, 'AOVs'],
  [/eicr|fixed\s*wire|electrical\s*test/i, 'Electrical testing'],
];

function hhmmNow(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function diffHhmm(start?: string | null, end?: string | null): number {
  if (!start || !end) return 0;
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  if ([sh, sm, eh, em].some((n) => Number.isNaN(n))) return 0;
  return Math.max(0, eh * 60 + em - (sh * 60 + sm));
}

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
      overdue: allJobs.filter(
        (j) => OPEN_STATUSES.includes(j.status) && !j.noTarget && j.targetAt && j.targetAt < now,
      ).length,
      rams: allJobs.filter((j) => OPEN_STATUSES.includes(j.status) && j.ramsRequired && !j.ramsSent).length,
      awaitingPo: allJobs.filter((j) => OPEN_STATUSES.includes(j.status) && j.awaitingPo).length,
      unassigned: allJobs.filter(
        (j) => OPEN_STATUSES.includes(j.status) && j.assignments.length === 0 && j.visits.length === 0,
      ).length,
    };

    const q = (query.q || '').trim().toLowerCase();
    let items = allJobs.filter((j) => {
      if (query.hideAuto === 'true' && j.autoLogged) return false;
      if (query.attn) {
        if (!OPEN_STATUSES.includes(j.status)) return false;
        if (query.attn === 'overdue' && (j.noTarget || !(j.targetAt && j.targetAt < now))) return false;
        if (query.attn === 'rams' && !(j.ramsRequired && !j.ramsSent)) return false;
        if (query.attn === 'po' && !j.awaitingPo) return false;
        if (query.attn === 'unassigned' && (j.assignments.length > 0 || j.visits.length > 0)) return false;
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
          if (j.assignments.length > 0 || j.visits.length > 0) return false;
        } else {
          const eid = Number(query.engineerId);
          const hasEng =
            j.assignments.some((a) => a.engineerId === eid) ||
            j.visits.some((v) => v.engineerId === eid);
          if (!hasEng) return false;
        }
      }
      if (q) {
        const hay = `${j.jobNumber} job-${j.jobNumber} ${j.name} ${j.category} ${j.orderRef || ''} ${j.client.name} ${j.site.name} ${j.site.postcode || ''} ${j.description || ''}`.toLowerCase();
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

  async parseWorksOrder(rawText: string) {
    const text = (rawText || '').trim();
    const clients = await this.repo.findAllClientsAndSitesForParser();

    const pcMatch = text.match(/\b([A-Z]{1,2}\d[A-Z\d]?)\s*(\d[A-Z]{2})\b/i);
    const extractedPostcode = pcMatch ? `${pcMatch[1].toUpperCase()} ${pcMatch[2].toUpperCase()}` : null;
    const normPc = extractedPostcode ? extractedPostcode.replace(/\s+/g, '') : null;

    let matchedClientId: number | null = null;
    let matchedSiteId: number | null = null;
    const lower = text.toLowerCase();

    if (normPc) {
      for (const c of clients) {
        const hit = c.sites.find((s) => (s.postcode || '').replace(/\s+/g, '').toUpperCase() === normPc);
        if (hit) {
          matchedClientId = c.id;
          matchedSiteId = hit.id;
          break;
        }
      }
    }

    if (!matchedSiteId) {
      for (const c of clients) {
        const hit = c.sites.find((s) => s.name && lower.includes(s.name.toLowerCase()));
        if (hit) {
          matchedClientId = c.id;
          matchedSiteId = hit.id;
          break;
        }
      }
    }

    if (!matchedClientId) {
      const cHit = clients.find(
        (c) =>
          (c.name && lower.includes(c.name.toLowerCase())) ||
          (c.accountRef && lower.includes(c.accountRef.toLowerCase())),
      );
      if (cHit) {
        matchedClientId = cHit.id;
        matchedSiteId = cHit.sites[0]?.id ?? null;
      }
    }

    const woMatch = text.match(
      /(?:works?\s*order|order\s*(?:no|number|ref|#)|wo\s*(?:no|#|:)|po\s*(?:no|#|:))\s*[:#-]?\s*([A-Z0-9][A-Z0-9\-\/]{2,24})/i,
    );
    const orderRef = woMatch ? woMatch[1].trim() : null;

    let category = 'Electrical';
    for (const [rx, cat] of CATEGORY_KEYWORDS) {
      if (rx.test(text)) {
        category = cat;
        break;
      }
    }

    let type: JobType = 'CALL';
    if (/\b(ppm|annual\s*service|6[\s-]*month|routine\s*service|preventative|inspection)\b/i.test(text)) {
      type = 'SERVICE';
    } else if (/\b(supply\s*and\s*fit|install|new\s*system|commissioning)\b/i.test(text)) {
      type = 'INSTALL';
    }

    let priority = 3;
    let hoursToAdd = 24;
    if (/\b(2\s*h(?:our|r)?s?|emergency|critical|p1)\b/i.test(text)) {
      priority = 1;
      hoursToAdd = 2;
    } else if (/\b(4\s*h(?:our|r)?s?|urgent|same\s*day|p2)\b/i.test(text)) {
      priority = 2;
      hoursToAdd = 4;
    } else if (/\b(24\s*h(?:our|r)?s?|next\s*day|high|p3)\b/i.test(text)) {
      priority = 3;
      hoursToAdd = 24;
    } else if (/\b(3\s*days?|72\s*h(?:our|r)?s?|medium|p4)\b/i.test(text)) {
      priority = 4;
      hoursToAdd = 72;
    } else if (/\b(10\s*days?|2\s*weeks?|p5)\b/i.test(text)) {
      priority = 5;
      hoursToAdd = 240;
    } else if (/\b(30\s*days?|1\s*month|routine|p6)\b/i.test(text)) {
      priority = 6;
      hoursToAdd = 720;
    } else if (/\b(planned|scheduled|p7)\b/i.test(text)) {
      priority = 7;
      hoursToAdd = 720;
    }

    const targetAt = new Date(Date.now() + hoursToAdd * 3600 * 1000).toISOString();
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const subjectLine = lines.find((l) => /^subject\s*:/i.test(l));
    const suggestedTitle = subjectLine
      ? subjectLine.replace(/^subject\s*:\s*/i, '').slice(0, 90)
      : (lines[0] || `${category} attendance`).slice(0, 90);

    return {
      matchedClientId,
      matchedSiteId,
      extractedPostcode,
      orderRef,
      category,
      type,
      priority,
      targetAt,
      suggestedTitle,
      cleanDescription: text,
    };
  }

  async get(idOrNo: number) {
    const job = await this.repo.findByIdOrNumber(idOrNo);
    if (!job) throw new NotFoundException('Job not found');
    return job;
  }

  /** Rejects a site that does not exist or belongs to another client. */
  private async assertSiteOfClient(siteId: number, clientId: number) {
    const site = await this.repo.findSiteClient(siteId);
    if (!site) throw new BadRequestException('Site not found');
    if (site.clientId !== clientId) throw new BadRequestException('The site does not belong to that client');
  }

  /** Every quote, with its value (billable cost lines, else the quoted value) and next site visit. */
  async listQuotes() {
    const quotes = await this.repo.findAllQuotes();
    return quotes.map(({ costLines, ...q }) => {
      const priced = costLines.reduce((sum, l) => sum + l.qty * l.unitSell, 0);
      return { ...q, quoteValue: Math.round((priced || q.value || 0) * 100) / 100 };
    });
  }

  async create(dto: CreateJobDto, actorName: string) {
    await this.assertSiteOfClient(dto.siteId, dto.clientId);
    const isQuote = dto.type === 'QUOTE';
    if (dto.quoteFor === 'QUOTE') throw new BadRequestException('A quote must be for a call-out, PPM, project or installation');
    const nextNo = (await this.repo.getMaxJobNumber()) + 1;
    const visitEngIds = dto.initialVisit?.engineerIds || [];
    const engIds = Array.from(new Set([...(dto.engineerIds || []), ...visitEngIds]));
    const initialStatus: JobStatus =
      dto.status || (engIds.length > 0 && !dto.awaitingPo ? 'ALLOCATED' : 'NEW');

    const scheduledDate = dto.initialVisit?.date
      ? new Date(`${dto.initialVisit.date}T${dto.initialVisit.startTime || '09:00'}:00`)
      : dto.scheduledAt
        ? new Date(dto.scheduledAt)
        : null;

    const job = await this.repo.create({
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
      targetAt: dto.noTarget ? null : dto.targetAt ? new Date(dto.targetAt) : null,
      scheduledAt: scheduledDate,
      noTarget: dto.noTarget ?? false,
      autoLogged: dto.autoLogged ?? false,
      awaitingPo: dto.awaitingPo ?? false,
      ramsRequired: dto.ramsRequired ?? false,
      ramsSent: dto.ramsSent ?? false,
      whatsappGroup: dto.whatsappGroup ?? false,
      officeNotesForEngineer: dto.officeNotesForEngineer || null,
      engineerNoteImportant: dto.engineerNoteImportant ?? false,
      internalNotes: dto.internalNotes || null,
      extrasJson: dto.extrasJson ? (dto.extrasJson as Prisma.InputJsonValue) : undefined,
      ...(isQuote
        ? { quoteStatus: 'draft', quoteFor: dto.quoteFor ?? 'CALL', fromJobNo: dto.fromJobNo ?? null }
        : {}),
      // A quoted price goes in the costs as a "Works as quoted" line, so later cost
      // lines add to it instead of replacing the job's value.
      costLines:
        dto.value && dto.value > 0
          ? {
              create: {
                kind: 'quote',
                description: dto.description?.trim() ? `Works as quoted, ${dto.description.trim()}` : 'Works as quoted',
                qty: 1,
                unitCost: 0,
                markupPct: 0,
                unitSell: dto.value,
                vatCode: 'std',
                addedBy: actorName,
              },
            }
          : undefined,
      assignments: engIds.length
        ? { create: engIds.map((engineerId) => ({ engineerId })) }
        : undefined,
      visits:
        dto.initialVisit && visitEngIds.length > 0
          ? {
              create: visitEngIds.map((engineerId) => ({
                engineerId,
                date: dto.initialVisit!.date,
                startTime: dto.initialVisit!.startTime || '09:00',
                endTime: dto.initialVisit!.endTime || '11:00',
                outcome: 'Booked',
              })),
            }
          : undefined,
      jobAssets:
        dto.assetIds && dto.assetIds.length > 0
          ? { create: dto.assetIds.map((assetId) => ({ assetId })) }
          : undefined,
      activities: {
        create: {
          actorName,
          kind: 'created',
          message: isQuote
            ? `Quote QU-${nextNo} created${dto.fromJobNo ? ` from job ${dto.fromJobNo}` : ''} (${dto.category})`
            : `Job #${nextNo} created (${dto.category})`,
        },
      },
    });

    return this.get(job.id);
  }

  async update(idOrNo: number, dto: UpdateJobDto, actorName: string) {
    const existing = await this.get(idOrNo);
    const { engineerIds, targetAt, scheduledAt, extrasJson, clientId, siteId, ...rest } = dto;
    const data: Prisma.JobUpdateInput = { ...rest };

    if (clientId !== undefined || siteId !== undefined) {
      const nextClient = clientId ?? existing.clientId;
      const nextSite = siteId ?? existing.siteId;
      await this.assertSiteOfClient(nextSite, nextClient);
      if (nextClient !== existing.clientId) data.client = { connect: { id: nextClient } };
      if (nextSite !== existing.siteId) data.site = { connect: { id: nextSite } };
    }

    if (extrasJson !== undefined) {
      data.extrasJson = extrasJson as Prisma.InputJsonValue;
    }
    if (targetAt !== undefined) data.targetAt = targetAt ? new Date(targetAt) : null;
    if (dto.noTarget === true) data.targetAt = null;
    if (scheduledAt !== undefined) data.scheduledAt = scheduledAt ? new Date(scheduledAt) : null;
    if (dto.status && !OPEN_STATUSES.includes(dto.status) && !existing.completedAt) {
      data.completedAt = new Date();
    }

    const activityMessages: string[] = [];
    const quoteFields = dto.quoteStatus !== undefined || dto.quoteFor !== undefined || dto.quoteLostReason !== undefined;
    if (quoteFields && existing.type !== 'QUOTE' && dto.type !== 'QUOTE') {
      throw new BadRequestException('Only quotes have a quote status');
    }
    if (dto.quoteFor === 'QUOTE') throw new BadRequestException('A quote must be for a call-out, PPM, project or installation');
    if (dto.quoteLostReason !== undefined) data.quoteLostReason = dto.quoteLostReason?.trim() || null;
    if (dto.quoteStatus && dto.quoteStatus !== existing.quoteStatus) {
      if (dto.quoteStatus === 'sent' && !existing.quoteSentAt) data.quoteSentAt = new Date();
      if (dto.quoteStatus !== 'declined' && dto.quoteLostReason === undefined) data.quoteLostReason = null;
      const label = dto.quoteStatus.charAt(0).toUpperCase() + dto.quoteStatus.slice(1);
      activityMessages.push(`Quote marked as ${label}${dto.quoteStatus === 'declined' && dto.quoteLostReason?.trim() ? `: ${dto.quoteLostReason.trim()}` : ''}`);
    }
    if (dto.status && (dto.status !== existing.status || dto.subStatus !== existing.subStatus)) {
      activityMessages.push(
        `Status changed to ${dto.status}${dto.subStatus ? ` (${dto.subStatus})` : ''}`,
      );
    }
    if (dto.type && dto.type !== existing.type) {
      activityMessages.push(`Job type changed to ${dto.type}`);
    }

    if (engineerIds !== undefined) {
      await this.repo.replaceAssignments(existing.id, engineerIds);
      activityMessages.push(`Updated engineer assignments (${engineerIds.length} assigned)`);
    }

    await this.repo.update(existing.id, data);

    for (const message of activityMessages) {
      await this.repo.createActivity(existing.id, actorName, 'status', message);
    }

    return this.get(existing.id);
  }

  private async getQuote(idOrNo: number) {
    const quote = await this.get(idOrNo);
    if (quote.type !== 'QUOTE') throw new BadRequestException(`Job ${quote.jobNumber} is not a quote`);
    return quote;
  }

  /** The quote was emailed: it is sent, its 30 days start again, and a re-send is a new revision. */
  async quoteSent(idOrNo: number, dto: QuoteSentDto, actorName: string) {
    const quote = await this.getQuote(idOrNo);
    if (quote.convertedJobNo) throw new BadRequestException(`Quote QU-${quote.jobNumber} is already job ${quote.convertedJobNo}`);
    const revised = !!quote.quoteSentAt;
    const revision = revised ? quote.quoteRevision + 1 : quote.quoteRevision;
    await this.repo.update(quote.id, {
      quoteStatus: quote.quoteStatus === 'accepted' ? 'accepted' : 'sent',
      quoteSentAt: new Date(),
      quoteRevision: revision,
      quoteLostReason: null,
    });
    await this.repo.createActivity(
      quote.id,
      actorName,
      'mail',
      `${revised ? `Revised quote (rev ${revision})` : 'Quote'} QU-${quote.jobNumber} sent to ${dto.to.trim()}`,
    );
    return this.get(quote.id);
  }

  async quoteChase(idOrNo: number, dto: QuoteChaseDto, actorName: string) {
    const quote = await this.getQuote(idOrNo);
    if (quote.quoteStatus !== 'sent') throw new BadRequestException('Only a sent quote can be chased');
    await this.repo.update(quote.id, { quoteChasedAt: new Date() });
    await this.repo.createActivity(
      quote.id,
      actorName,
      'mail',
      `Quote QU-${quote.jobNumber} chased${dto.to?.trim() ? ` with ${dto.to.trim()}` : ''}`,
    );
    return this.get(quote.id);
  }

  /**
   * The client accepted. With createJob, a new job of the quoted type is made with the works, price,
   * assets and documents copied over, as the prototype's qMakeJob; without an order number it is
   * flagged as awaiting a purchase order.
   */
  async quoteAccept(idOrNo: number, dto: QuoteAcceptDto, actorName: string) {
    const quote = await this.getQuote(idOrNo);
    const po = dto.orderRef?.trim() || null;
    const was = quote.quoteStatus ?? 'draft';
    const patch: Prisma.JobUpdateInput = {
      quoteStatus: 'accepted',
      quoteLostReason: null,
      ...(po ? { orderRef: po } : {}),
    };
    if (!dto.createJob || quote.convertedJobNo) {
      await this.repo.update(quote.id, patch);
      if (was !== 'accepted') {
        await this.repo.createActivity(quote.id, actorName, 'status', `Quote marked as Accepted${po ? `, order no. ${po}` : ''}`);
      }
      return { quote: await this.get(quote.id), job: null };
    }
    const jobNumber = (await this.repo.getMaxJobNumber()) + 1;
    const made = await this.repo.convertQuote(
      quote.id,
      {
        jobNumber,
        type: quote.quoteFor && quote.quoteFor !== 'QUOTE' ? quote.quoteFor : 'CALL',
        name: quote.name,
        description: quote.description,
        category: quote.category,
        client: { connect: { id: quote.clientId } },
        site: { connect: { id: quote.siteId } },
        orderRef: po ?? 'None',
        priority: 7,
        status: 'NEW',
        noTarget: true,
        awaitingPo: !po,
        value: quote.value,
        fromQuoteNo: quote.jobNumber,
        officeNotesForEngineer: quote.officeNotesForEngineer,
        engineerNoteImportant: quote.engineerNoteImportant,
        internalNotes: quote.internalNotes,
        ramsRequired: quote.ramsRequired,
        activities: {
          create: {
            actorName,
            kind: 'created',
            message: `Job ${jobNumber} created from quote QU-${quote.jobNumber}${po ? `, order no. ${po}` : ', purchase order still to come'}`,
          },
        },
      },
      patch,
      { actorName, message: `Converted to job {job}${was !== 'accepted' ? ` (was ${was.charAt(0).toUpperCase()}${was.slice(1)})` : ''}` },
    );
    return { quote: await this.get(quote.id), job: await this.get(made.id) };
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
    const poNumber = await this.repo.nextPurchaseOrderNumber();
    const markups = dto.lines?.map((l) => l.markupPct ?? 20) ?? [20];
    const lines =
      dto.lines && dto.lines.length > 0
        ? dto.lines.map((l) => ({
            description: l.description.trim(),
            code: l.code?.trim() || null,
            qty: l.qty,
            unitCost: l.unitCost,
          }))
        : [
            {
              description: (dto.description || 'Materials').trim(),
              code: null,
              qty: dto.qty || 1,
              unitCost: dto.unitPrice || 0,
            },
          ];

    const total = lines.reduce((sum, l) => sum + l.qty * l.unitCost, 0);
    const totalQty = lines.reduce((sum, l) => sum + l.qty, 0);
    const summaryDesc =
      dto.description?.trim() ||
      (lines.length === 1 ? lines[0].description : `${lines[0].description} (+${lines.length - 1} more)`);

    const po = await this.repo.createPurchaseOrder({
      poNumber,
      job: { connect: { id: existing.id } },
      supplier: dto.supplier.trim(),
      description: summaryDesc,
      qty: totalQty,
      unitPrice: totalQty > 0 ? Number((total / totalQty).toFixed(2)) : 0,
      total,
      raisedBy: actorName,
      deliveryType: dto.deliveryType || 'Collection',
      notes: dto.notes?.trim() || null,
      fromApp: dto.fromApp ?? false,
      lines: { create: lines },
    });

    await this.repo.createActivity(
      existing.id,
      actorName,
      'po',
      `Raised ${poNumber} with ${dto.supplier.trim()} (£${total.toFixed(2)})`,
    );

    // The items go into the job's costs straight away, as in the prototype.
    const existingLines = await this.repo.listCostLines(existing.id);
    for (const [i, l] of lines.entries()) {
      const markupPct = markups[i] ?? 20;
      await this.repo.createCostLine({
        jobId: existing.id,
        sortOrder: existingLines.length + i,
        kind: 'po',
        description: l.description,
        qty: l.qty,
        unitCost: l.unitCost,
        markupPct,
        unitSell: Number((l.unitCost * (1 + markupPct / 100)).toFixed(2)),
        vatCode: 'std',
        poId: po.id,
        addedBy: actorName,
      });
    }
    await this.recomputeJobValue(existing.id);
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

  /** A document on this job, or a 404. */
  private async jobAttachment(idOrNo: number, attachmentId: number) {
    const job = await this.get(idOrNo);
    const att = await this.repo.findAttachment(attachmentId);
    if (!att || att.jobId !== job.id) throw new NotFoundException('Document not found');
    return { job, att };
  }

  async updateAttachment(idOrNo: number, attachmentId: number, dto: UpdateAttachmentDto) {
    const { att } = await this.jobAttachment(idOrNo, attachmentId);
    return this.repo.updateAttachment(att.id, {
      ...(dto.filename !== undefined ? { filename: dto.filename.trim() } : {}),
      ...(dto.visibleToEngineer !== undefined ? { visibleToEngineer: dto.visibleToEngineer } : {}),
    });
  }

  async deleteAttachment(idOrNo: number, attachmentId: number, actorName: string) {
    const { job, att } = await this.jobAttachment(idOrNo, attachmentId);
    await this.repo.deleteAttachment(att.id);
    await this.repo.createActivity(job.id, actorName, 'edit', `Deleted ${att.filename}`);
    return { ok: true };
  }

  // ---- Visits ----
  /** The schedule diary: visits on non-archived jobs and engineer absences, `from` to `to` inclusive. */
  async schedule(from?: string, to?: string) {
    const ymd = /^\d{4}-\d{2}-\d{2}$/;
    if (!from || !to || !ymd.test(from) || !ymd.test(to)) {
      throw new BadRequestException('from and to are required, as YYYY-MM-DD');
    }
    if (from > to) throw new BadRequestException('from must not be after to');
    const days = (Date.parse(to) - Date.parse(from)) / 86_400_000;
    if (days > 62) throw new BadRequestException('Ask for at most 62 days at a time');
    const [visits, absences] = await this.repo.scheduleRange(from, to);
    return { visits, absences };
  }

  listVisits(params: { date?: string; from?: string; to?: string; engineerId?: string; unreviewed?: string }) {
    const where: Prisma.JobVisitWhereInput = {};
    if (params.date) where.date = params.date;
    else if (params.from || params.to) {
      where.date = {
        ...(params.from ? { gte: params.from } : {}),
        ...(params.to ? { lte: params.to } : {}),
      };
    }
    if (params.engineerId) where.engineerId = Number(params.engineerId);
    if (params.unreviewed === 'true') {
      where.reportReviewed = false;
      where.outcome = { notIn: ['Booked', 'Travelling', 'On site'] };
    }
    return this.repo.listVisits(where);
  }

  async createVisit(idOrNo: number, dto: CreateVisitDto, actorName: string) {
    const job = await this.get(idOrNo);
    const engIds = dto.engineerIds?.length
      ? dto.engineerIds
      : dto.engineerId
        ? [dto.engineerId]
        : [];
    if (!engIds.length) throw new BadRequestException('Select at least one engineer');

    for (const engineerId of engIds) {
      await this.assertNotOff(engineerId, dto.date, dto.startTime || '09:00', dto.endTime || '11:00');
    }

    const created: Awaited<ReturnType<typeof this.repo.createVisit>>[] = [];
    for (const engineerId of engIds) {
      const v = await this.repo.createVisit({
        jobId: job.id,
        engineerId,
        date: dto.date,
        startTime: dto.startTime || '09:00',
        endTime: dto.endTime || '11:00',
        isReturn: dto.isReturn ?? false,
        outcome: 'Booked',
      });
      await this.repo.ensureAssignment(job.id, engineerId);
      created.push(v);
    }

    const patch: Prisma.JobUpdateInput = {};
    if (job.status === 'NEW' && !job.awaitingPo) {
      patch.status = 'ALLOCATED';
    }
    if (dto.isReturn) patch.returnVisit = true;
    if (Object.keys(patch).length) await this.repo.update(job.id, patch);
    await this.syncScheduledAt(job.id);

    await this.repo.createActivity(
      job.id,
      actorName,
      'visit',
      `Booked visit on ${dto.date} (${dto.startTime || '09:00'}–${dto.endTime || '11:00'}) for ${created.map((c) => c.engineer.name).join(', ')}`,
    );
    return created;
  }

  /**
   * The job's "Scheduled" date follows its next booked visit. With none booked it keeps
   * the last value (the visit that happened), unless the job has no visits at all.
   */
  private async syncScheduledAt(jobId: number) {
    const { next, total } = await this.repo.visitScheduleInfo(jobId);
    if (next) await this.repo.update(jobId, { scheduledAt: new Date(`${next.date}T${next.startTime}:00`) });
    else if (total === 0) await this.repo.update(jobId, { scheduledAt: null });
  }

  /**
   * Move several booked visits together (the schedule's multi-select). Every move is checked
   * first (exists, booked, not locked, times valid, engineer not off); if any fails nothing moves.
   */
  async moveVisits(dto: MoveVisitsDto, actorName: string) {
    const ids = dto.moves.map((m) => m.id);
    if (new Set(ids).size !== ids.length) throw new BadRequestException('Each visit can only be moved once');
    const visits = await this.repo.findVisitsByIds(ids);
    const byId = new Map(visits.map((v) => [v.id, v]));
    const toMin = (t: string) => {
      const [h, m] = t.split(':').map(Number);
      return h * 60 + m;
    };
    const plan: { v: (typeof visits)[number]; engineerId: number; date: string; startTime: string; endTime: string }[] = [];
    for (const m of dto.moves) {
      const v = byId.get(m.id);
      if (!v) throw new NotFoundException(`Visit ${m.id} not found`);
      if (v.outcome !== 'Booked') throw new BadRequestException(`A visit that is ${v.outcome.toLowerCase()} can't be moved`);
      if (v.locked) throw new BadRequestException(`${v.engineer.name}'s visit on ${v.date} is locked. Unlock it to move it`);
      const next = {
        v,
        engineerId: m.engineerId ?? v.engineerId,
        date: m.date ?? v.date,
        startTime: m.startTime ?? v.startTime,
        endTime: m.endTime ?? v.endTime,
      };
      if (toMin(next.endTime) <= toMin(next.startTime)) {
        throw new BadRequestException('A visit must finish after it starts, on the same day');
      }
      await this.assertNotOff(next.engineerId, next.date, next.startTime, next.endTime);
      plan.push(next);
    }
    const changed = plan.filter(
      (p) =>
        p.engineerId !== p.v.engineerId || p.date !== p.v.date || p.startTime !== p.v.startTime || p.endTime !== p.v.endTime,
    );
    if (!changed.length) return { moved: 0 };

    await this.repo.moveVisits(
      changed.map((p) => ({
        id: p.v.id,
        data: { engineerId: p.engineerId, date: p.date, startTime: p.startTime, endTime: p.endTime },
      })),
    );
    const names = new Map<number, string>();
    for (const p of changed) {
      if (p.engineerId !== p.v.engineerId) {
        await this.repo.ensureAssignment(p.v.jobId, p.engineerId);
        if (!names.has(p.engineerId)) {
          const [moved] = await this.repo.findVisitsByIds([p.v.id]);
          names.set(p.engineerId, moved?.engineer.name ?? 'another engineer');
        }
      }
      const when = `${p.date} (${p.startTime}–${p.endTime})`;
      await this.repo.createActivity(
        p.v.jobId,
        actorName,
        'visit',
        p.engineerId !== p.v.engineerId
          ? `Visit moved from ${p.v.engineer.name} to ${names.get(p.engineerId)}, ${when}`
          : `${p.v.engineer.name}'s visit moved to ${when}`,
      );
    }
    for (const jobId of new Set(changed.map((p) => p.v.jobId))) await this.syncScheduledAt(jobId);
    return { moved: changed.length };
  }

  /** Refuse a booking that overlaps the engineer's leave, sickness, training or other time off. */
  private async assertNotOff(engineerId: number, date: string, start: string, end: string) {
    const toMin = (t: string) => {
      const [h, m] = t.split(':').map(Number);
      return h * 60 + (m || 0);
    };
    const LABEL = { LEAVE: 'annual leave', SICK: 'off sick', TRAINING: 'training', CUSTOM: 'off' } as const;
    for (const a of await this.repo.absencesOn(engineerId, date)) {
      const aStart = a.startTime ?? '00:00';
      const aEnd = a.endTime ?? '24:00';
      if (toMin(start) < toMin(aEnd) && toMin(aStart) < toMin(end)) {
        const what = a.type === 'CUSTOM' && a.note ? a.note : LABEL[a.type];
        const when = a.startTime ? `${aStart} to ${aEnd}` : 'all day';
        throw new BadRequestException(`${a.engineer.name} is ${what} on ${date} (${when})`);
      }
    }
  }

  async updateVisit(idOrNo: number, visitId: number, dto: UpdateVisitDto, actorName: string) {
    const job = await this.get(idOrNo);
    const visit = await this.repo.findVisitById(visitId);
    if (!visit || visit.jobId !== job.id) throw new NotFoundException('Visit not found');

    if (dto.action === 'start-travel') {
      const now = hhmmNow();
      const updated = await this.repo.updateVisit(visit.id, {
        outcome: 'Travelling',
        travelStartedAt: now,
      });
      if (job.status === 'NEW' || job.status === 'ALLOCATED') {
        await this.repo.update(job.id, { status: 'PROGRESS' });
      }
      await this.repo.createActivity(job.id, actorName, 'visit', `${visit.engineer.name} started travel (${now})`);
      return updated;
    }

    if (dto.action === 'arrive') {
      const now = hhmmNow();
      const travelMins = visit.travelStartedAt ? diffHhmm(visit.travelStartedAt, now) : visit.travelMins;
      const updated = await this.repo.updateVisit(visit.id, {
        outcome: 'On site',
        arrivedAt: now,
        travelMins,
      });
      await this.repo.update(job.id, { status: 'PROGRESS' });
      await this.repo.createActivity(job.id, actorName, 'visit', `${visit.engineer.name} arrived on site (${now})`);
      return updated;
    }

    if (dto.action === 'complete') {
      const now = hhmmNow();
      const outcome = dto.outcome || 'Complete';
      const onSiteMins =
        dto.onSiteMins !== undefined
          ? dto.onSiteMins
          : visit.arrivedAt
            ? diffHhmm(visit.arrivedAt, now)
            : visit.onSiteMins;
      const updated = await this.repo.updateVisit(visit.id, {
        outcome,
        leftAt: now,
        onSiteMins,
        travelMins: dto.travelMins ?? visit.travelMins,
        workCarriedOut: dto.workCarriedOut ?? visit.workCarriedOut,
        officeOnlyNote: dto.officeOnlyNote ?? visit.officeOnlyNote,
        partsNeeded: dto.partsNeeded ?? visit.partsNeeded,
        customerName: dto.customerName ?? visit.customerName,
        customerPosition: dto.customerPosition ?? visit.customerPosition,
        customerSigUrl: dto.customerSigUrl ?? visit.customerSigUrl,
        engineerSigUrl: dto.engineerSigUrl ?? visit.engineerSigUrl,
      });

      const jobPatch: Prisma.JobUpdateInput = {
        completionOutcome: outcome,
        customerName: dto.customerName ?? job.customerName,
        engineerNotes: dto.workCarriedOut ?? job.engineerNotes,
        customerSigned: Boolean(dto.customerSigUrl || job.customerSigned),
        engineerSigned: Boolean(dto.engineerSigUrl || job.engineerSigned),
      };

      if (outcome === 'Complete') {
        jobPatch.status = 'COMPLETED';
        jobPatch.subStatus = null;
        jobPatch.completedAt = job.completedAt || new Date();
        jobPatch.returnVisit = false;
      } else if (outcome === 'End of day') {
        jobPatch.status = 'PROGRESS';
        jobPatch.subStatus = 'End of day';
      } else {
        jobPatch.status = 'PARTS';
        jobPatch.subStatus = outcome;
        jobPatch.returnVisit = true;
        if (dto.partsNeeded || dto.workCarriedOut) {
          jobPatch.returnVisitDesc = dto.partsNeeded || dto.workCarriedOut;
        }
      }

      await this.repo.update(job.id, jobPatch);
      await this.repo.createActivity(
        job.id,
        actorName,
        'visit',
        `${visit.engineer.name} finished visit: ${outcome}`,
      );
      return updated;
    }

    if (dto.action === 'reopen') {
      const now = hhmmNow();
      const reopened = await this.repo.createVisit({
        jobId: job.id,
        engineerId: visit.engineerId,
        date: todayIso(),
        startTime: now,
        endTime: visit.endTime,
        outcome: 'On site',
        isReturn: true,
        arrivedAt: now,
        workCarriedOut: visit.workCarriedOut,
      });
      await this.repo.update(job.id, { status: 'PROGRESS', subStatus: null });
      await this.repo.createActivity(
        job.id,
        actorName,
        'visit',
        `${visit.engineer.name} reopened visit to edit`,
      );
      return reopened;
    }

    if (
      (dto.engineerId !== undefined && dto.engineerId !== visit.engineerId) ||
      (dto.date !== undefined && dto.date !== visit.date) ||
      (dto.startTime !== undefined && dto.startTime !== visit.startTime) ||
      (dto.endTime !== undefined && dto.endTime !== visit.endTime)
    ) {
      if (visit.locked && dto.locked !== false) {
        throw new BadRequestException('This visit is locked. Unlock it to move it');
      }
      await this.assertNotOff(
        dto.engineerId ?? visit.engineerId,
        dto.date ?? visit.date,
        dto.startTime ?? visit.startTime,
        dto.endTime ?? visit.endTime,
      );
    }

    const updated = await this.repo.updateVisit(visit.id, {
      ...(dto.engineerId !== undefined ? { engineerId: dto.engineerId } : {}),
      ...(dto.date !== undefined ? { date: dto.date } : {}),
      ...(dto.startTime !== undefined ? { startTime: dto.startTime } : {}),
      ...(dto.endTime !== undefined ? { endTime: dto.endTime } : {}),
      ...(dto.outcome !== undefined ? { outcome: dto.outcome } : {}),
      ...(dto.isReturn !== undefined ? { isReturn: dto.isReturn } : {}),
      ...(dto.locked !== undefined ? { locked: dto.locked } : {}),
      ...(dto.scheduleNote !== undefined ? { scheduleNote: dto.scheduleNote?.trim() || null } : {}),
      ...(dto.travelMins !== undefined ? { travelMins: dto.travelMins } : {}),
      ...(dto.onSiteMins !== undefined ? { onSiteMins: dto.onSiteMins } : {}),
      ...(dto.workCarriedOut !== undefined ? { workCarriedOut: dto.workCarriedOut } : {}),
      ...(dto.officeOnlyNote !== undefined ? { officeOnlyNote: dto.officeOnlyNote } : {}),
      ...(dto.reportReviewed !== undefined ? { reportReviewed: dto.reportReviewed } : {}),
      ...(dto.reportSentAt !== undefined
        ? { reportSentAt: dto.reportSentAt ? new Date(dto.reportSentAt) : null }
        : {}),
    });

    if (dto.engineerId) {
      await this.repo.ensureAssignment(job.id, dto.engineerId);
    }

    const moved =
      (dto.date !== undefined && dto.date !== visit.date) ||
      (dto.startTime !== undefined && dto.startTime !== visit.startTime) ||
      (dto.endTime !== undefined && dto.endTime !== visit.endTime);
    const reassigned = dto.engineerId !== undefined && dto.engineerId !== visit.engineerId;
    if (moved || reassigned) {
      const when = `${updated.date} (${updated.startTime}–${updated.endTime})`;
      await this.repo.createActivity(
        job.id,
        actorName,
        'visit',
        reassigned
          ? `Visit on ${when} moved from ${visit.engineer.name} to ${updated.engineer?.name ?? 'another engineer'}`
          : `${visit.engineer.name}'s visit moved to ${when}`,
      );
      await this.syncScheduledAt(job.id);
    }
    return updated;
  }

  async deleteVisit(idOrNo: number, visitId: number, actorName: string) {
    const job = await this.get(idOrNo);
    const visit = await this.repo.findVisitById(visitId);
    if (!visit || visit.jobId !== job.id) throw new NotFoundException('Visit not found');
    await this.repo.deleteVisit(visit.id);
    await this.repo.createActivity(
      job.id,
      actorName,
      'visit',
      `Removed visit on ${visit.date} (${visit.engineer.name})`,
    );
    await this.syncScheduledAt(job.id);
    return { ok: true };
  }

  // ---- Cost Lines ----
  private async recomputeJobValue(jobId: number) {
    const lines = await this.repo.listCostLines(jobId);
    // The job's value is what would be invoiced: every billable line, whatever its source.
    const totalSell = lines
      .filter((l) => l.billable)
      .reduce((sum, l) => sum + Number(l.qty || 0) * Number(l.unitSell || 0), 0);
    await this.repo.update(jobId, { value: Number(totalSell.toFixed(2)) });
  }

  async addCostLine(idOrNo: number, dto: CreateCostLineDto, actorName: string) {
    const job = await this.get(idOrNo);
    const existingLines = await this.repo.listCostLines(job.id);
    const kind = dto.kind || 'item';
    const qty = dto.qty ?? 1;
    const unitCost = dto.unitCost ?? 0;
    const markupPct = dto.markupPct ?? 20;
    const unitSell =
      dto.unitSell !== undefined
        ? dto.unitSell
        : Number((unitCost * (1 + markupPct / 100)).toFixed(2));

    const line = await this.repo.createCostLine({
      jobId: job.id,
      sortOrder: existingLines.length,
      kind,
      description: dto.description.trim(),
      qty,
      unitCost,
      markupPct,
      unitSell,
      vatCode: dto.vatCode || 'std',
      stockItemId: dto.stockItemId ?? null,
      engineerId: dto.engineerId ?? null,
      tbc: dto.tbc ?? false,
      billable: dto.billable ?? true,
      addedBy: actorName,
    });

    if (dto.stockItemId && dto.deductStock !== false) {
      await this.repo.adjustStockDelta(
        dto.stockItemId,
        -Math.max(1, Math.round(qty)),
        `Used on Job #${job.jobNumber}`,
        actorName,
      );
    }

    await this.recomputeJobValue(job.id);
    await this.repo.createActivity(
      job.id,
      actorName,
      'cost',
      `Added cost line: ${dto.description.trim()} (${qty} × £${unitSell.toFixed(2)})`,
    );
    return line;
  }

  async updateCostLine(idOrNo: number, lineId: number, dto: UpdateCostLineDto) {
    const job = await this.get(idOrNo);
    const line = await this.repo.findCostLineById(lineId);
    if (!line || line.jobId !== job.id) throw new NotFoundException('Cost line not found');

    const unitCost = dto.unitCost ?? line.unitCost;
    const markupPct = dto.markupPct ?? line.markupPct;
    const unitSell =
      dto.unitSell !== undefined
        ? dto.unitSell
        : dto.unitCost !== undefined || dto.markupPct !== undefined
          ? Number((unitCost * (1 + markupPct / 100)).toFixed(2))
          : line.unitSell;

    const updated = await this.repo.updateCostLine(line.id, {
      ...(dto.kind !== undefined ? { kind: dto.kind } : {}),
      ...(dto.description !== undefined ? { description: dto.description.trim() } : {}),
      ...(dto.qty !== undefined ? { qty: dto.qty } : {}),
      unitCost,
      markupPct,
      unitSell,
      ...(dto.vatCode !== undefined ? { vatCode: dto.vatCode } : {}),
      ...(dto.billable !== undefined ? { billable: dto.billable } : {}),
      ...(dto.tbc !== undefined ? { tbc: dto.tbc } : dto.unitCost && dto.unitCost > 0 ? { tbc: false } : {}),
    });

    await this.recomputeJobValue(job.id);
    return updated;
  }

  async reorderCostLines(idOrNo: number, lineIds: number[]) {
    const job = await this.get(idOrNo);
    await this.repo.reorderCostLines(job.id, lineIds);
    return this.repo.listCostLines(job.id);
  }

  async deleteCostLine(idOrNo: number, lineId: number, returnToVan: boolean, actorName: string) {
    const job = await this.get(idOrNo);
    const line = await this.repo.findCostLineById(lineId);
    if (!line || line.jobId !== job.id) throw new NotFoundException('Cost line not found');

    if (returnToVan && line.stockItemId) {
      await this.repo.adjustStockDelta(
        line.stockItemId,
        Math.max(1, Math.round(line.qty)),
        `Returned from Job #${job.jobNumber}`,
        actorName,
      );
    }

    await this.repo.deleteCostLine(line.id);
    await this.recomputeJobValue(job.id);
    return { ok: true };
  }

  // ---- Job Assets ----
  async syncJobAssets(idOrNo: number, assetIds: number[]) {
    const job = await this.get(idOrNo);
    return this.repo.syncJobAssets(job.id, assetIds);
  }

  async updateJobAsset(
    idOrNo: number,
    assetIdOrRowId: number,
    dto: UpdateJobAssetDto,
    actorName: string,
  ) {
    const job = await this.get(idOrNo);
    const ja = await this.repo.findJobAsset(job.id, assetIdOrRowId);
    if (!ja) throw new NotFoundException('Job asset not found');

    const isDone = dto.formStatus === 'PASS' || dto.formStatus === 'FAIL';
    const updated = await this.repo.updateJobAsset(ja.id, {
      ...(dto.assignedEngineerId !== undefined ? { assignedEngineerId: dto.assignedEngineerId } : {}),
      ...(dto.engineerNote !== undefined ? { engineerNote: dto.engineerNote } : {}),
      ...(dto.formStatus !== undefined ? { formStatus: dto.formStatus } : {}),
      ...(dto.condition !== undefined ? { condition: dto.condition } : {}),
      ...(dto.remedialNotes !== undefined ? { remedialNotes: dto.remedialNotes } : {}),
      ...(dto.formDataJson !== undefined
        ? { formDataJson: dto.formDataJson as Prisma.InputJsonValue }
        : {}),
      ...(dto.certificateHtml !== undefined ? { certificateHtml: dto.certificateHtml } : {}),
      ...(isDone
        ? {
            completedBy: dto.completedBy || actorName,
            completedAt: dto.completedAt ? new Date(dto.completedAt) : new Date(),
          }
        : {}),
    });

    if (isDone) {
      const nextDue = new Date(Date.now() + (ja.asset.ppmIntervalDays || 180) * 86400000);
      await this.repo.updateSiteAssetStatus(ja.assetId, {
        lastServiceAt: new Date(),
        nextServiceDue: nextDue,
        condition: dto.condition || ja.asset.condition,
        status: dto.formStatus === 'FAIL' ? 'REMEDIAL' : 'COMPLIANT',
      });
      await this.repo.createActivity(
        job.id,
        actorName,
        'form',
        `Service sheet ${dto.formStatus} for ${ja.asset.name} (${ja.asset.assetTag})`,
      );
    }

    return updated;
  }

  async deleteJob(idOrNo: number) {
    const job = await this.get(idOrNo);
    await this.repo.deleteJob(job.id);
    return { ok: true };
  }
}
