import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { JobStatus } from '@prisma/client';
import { ukHM, ukYmd } from '../../common/uk-time';
import { PrismaService } from '../../prisma/prisma.service';

const todayYmd = () => ukYmd();
const nowHM = () => ukHM();

/** Office roles may look at, and act for, any engineer. Engineers and subcontractors only for themselves. */
const OFFICE_ROLES = ['DIRECTOR', 'OFFICE'];
/** A failing answer on a check, as the prototype marks it. */
const isFail = (r: unknown) => r === 'Fail' || r === 'No';

@Injectable()
export class MobileService {
  constructor(private readonly prisma: PrismaService) {}

  async listEngineers() {
    return this.prisma.engineer.findMany({
      where: { isSubcontractor: false, isActive: true },
      orderBy: { id: 'asc' },
      select: {
        id: true,
        code: true,
        name: true,
        avatarColor: true,
        vanReg: true,
        email: true,
        phone: true,
      },
      take: 25,
    });
  }

  /**
   * The engineer whose day to show. Office users may pick any engineer (and fall back to the first one,
   * for the "Viewing X · Change" picker); engineers and subcontractors only ever get their own record.
   */
  private async resolveEngineerId(userId: number, explicitEngineerId?: number, role?: string): Promise<number> {
    const linked = await this.prisma.engineer.findFirst({
      where: { userId },
      select: { id: true },
    });
    if (!OFFICE_ROLES.includes(role ?? '')) {
      if (!linked) throw new ForbiddenException('Your account is not linked to an engineer. Ask the office.');
      return linked.id;
    }
    if (explicitEngineerId) return explicitEngineerId;
    if (linked) return linked.id;
    const first = await this.prisma.engineer.findFirst({
      where: { isSubcontractor: false, isActive: true },
      orderBy: { id: 'asc' },
      select: { id: true },
    });
    if (!first) throw new NotFoundException('No engineer found');
    return first.id;
  }

  /** Engineers and subcontractors may only act on their own visits. */
  async assertCanActOnVisit(user: { id: number; role: string }, visitId: number) {
    if (OFFICE_ROLES.includes(user.role)) return;
    const visit = await this.prisma.jobVisit.findUnique({
      where: { id: visitId },
      select: { engineer: { select: { userId: true } } },
    });
    if (!visit) throw new NotFoundException('Visit not found');
    if (visit.engineer.userId !== user.id) throw new ForbiddenException('This visit is not yours');
  }

  /** Engineers and subcontractors may only work on jobs they have a visit on or are assigned to. */
  async assertCanActOnJob(user: { id: number; role: string }, jobId: number) {
    if (OFFICE_ROLES.includes(user.role)) return;
    const [visit, assignment] = await Promise.all([
      this.prisma.jobVisit.findFirst({ where: { jobId, engineer: { userId: user.id } }, select: { id: true } }),
      this.prisma.jobAssignment.findFirst({ where: { jobId, engineer: { userId: user.id } }, select: { id: true } }),
    ]);
    if (!visit && !assignment) throw new ForbiddenException('This job is not yours');
  }

  async getSchedule(userId: number, date?: string, explicitEngineerId?: number, role?: string) {
    const targetDate = date || todayYmd();
    const engineerId = await this.resolveEngineerId(userId, explicitEngineerId, role);

    const [engineer, visits, clockEntry] = await Promise.all([
      this.prisma.engineer.findUnique({
        where: { id: engineerId },
        select: {
          id: true,
          code: true,
          name: true,
          avatarColor: true,
          vanReg: true,
          email: true,
          phone: true,
        },
      }),
      this.prisma.jobVisit.findMany({
        where: { engineerId, date: targetDate },
        orderBy: { startTime: 'asc' },
        include: {
          job: {
            include: {
              client: true,
              site: true,
              attachments: true,
              costLines: { orderBy: { sortOrder: 'asc' } },
              purchaseOrders: { include: { lines: true } },
              jobAssets: {
                include: {
                  asset: true,
                },
              },
            },
          },
        },
      }),
      this.prisma.clockEntry.findUnique({
        where: { userId_date: { userId, date: todayYmd() } },
      }),
    ]);

    return {
      date: targetDate,
      engineer,
      clock: clockEntry
        ? {
            on: ukHM(clockEntry.clockedOnAt),
            off: clockEntry.clockedOffAt ? ukHM(clockEntry.clockedOffAt) : undefined,
          }
        : {},
      visits,
    };
  }

  async startTravel(visitId: number, actorName: string) {
    const visit = await this.prisma.jobVisit.findUnique({
      where: { id: visitId },
      include: { job: true },
    });
    if (!visit) throw new NotFoundException('Visit not found');

    const time = nowHM();
    const updated = await this.prisma.jobVisit.update({
      where: { id: visitId },
      data: {
        travelStartedAt: visit.travelStartedAt || time,
        outcome: 'Travelling',
      },
    });

    await this.prisma.jobActivity.create({
      data: {
        jobId: visit.jobId,
        actorName,
        kind: 'pin',
        message: visit.isReturn
          ? 'Started travel back to site'
          : 'Started travel to site',
      },
    });

    return updated;
  }

  async arriveOnSite(visitId: number, actorName: string) {
    const visit = await this.prisma.jobVisit.findUnique({
      where: { id: visitId },
      include: { job: true },
    });
    if (!visit) throw new NotFoundException('Visit not found');

    const time = nowHM();
    const updated = await this.prisma.jobVisit.update({
      where: { id: visitId },
      data: {
        travelStartedAt: visit.travelStartedAt || time,
        arrivedAt: time,
        leftAt: null,
        outcome: 'On site',
      },
    });

    if (visit.job.status !== JobStatus.PROGRESS) {
      await this.prisma.job.update({
        where: { id: visit.jobId },
        data: { status: JobStatus.PROGRESS },
      });
    }

    await this.prisma.jobActivity.create({
      data: {
        jobId: visit.jobId,
        actorName,
        kind: 'pin',
        message: 'Arrived on site',
      },
    });

    return updated;
  }

  async completeVisit(
    visitId: number,
    body: {
      outcome: string;
      workCarriedOut: string;
      officeOnlyNote?: string;
      partsNeeded?: string;
      customerName?: string;
      customerSigUrl?: string;
      engineerSigUrl?: string;
    },
    actorName: string,
  ) {
    const visit = await this.prisma.jobVisit.findUnique({
      where: { id: visitId },
      include: { job: true },
    });
    if (!visit) throw new NotFoundException('Visit not found');
    if (!body.outcome || !body.workCarriedOut?.trim()) {
      throw new BadRequestException('Outcome and work carried out are required');
    }

    const time = nowHM();
    const mappedOutcome =
      body.outcome === 'Complete' || body.outcome === 'End of day'
        ? 'Completed'
        : body.outcome;

    const updated = await this.prisma.jobVisit.update({
      where: { id: visitId },
      data: {
        leftAt: time,
        outcome: mappedOutcome,
        workCarriedOut: body.workCarriedOut.trim(),
        officeOnlyNote: body.officeOnlyNote?.trim() || null,
        partsNeeded: body.partsNeeded?.trim() || null,
        customerName: body.customerName?.trim() || null,
        customerSigUrl: body.customerSigUrl || null,
        engineerSigUrl: body.engineerSigUrl || null,
      },
    });

    if (body.outcome === 'Complete') {
      await this.prisma.job.update({
        where: { id: visit.jobId },
        data: {
          status: JobStatus.COMPLETED,
          completionOutcome: body.outcome,
          completedAt: new Date(),
          customerName: body.customerName?.trim() || visit.job.customerName,
          customerSigned: Boolean(body.customerSigUrl),
          engineerSigned: Boolean(body.engineerSigUrl),
        },
      });
    } else if (body.outcome === 'Parts required') {
      await this.prisma.job.update({
        where: { id: visit.jobId },
        data: {
          status: JobStatus.PARTS,
          subStatus: body.outcome,
          completionOutcome: body.outcome,
        },
      });
    }

    await this.prisma.jobActivity.create({
      data: {
        jobId: visit.jobId,
        actorName,
        kind: body.outcome === 'Complete' ? 'done' : 'warn',
        message: `Visit finished: ${body.outcome}`,
      },
    });

    return updated;
  }

  async reopenVisit(visitId: number, actorName: string) {
    const old = await this.prisma.jobVisit.findUnique({
      where: { id: visitId },
    });
    if (!old) throw new NotFoundException('Visit not found');

    const time = nowHM();
    const created = await this.prisma.jobVisit.create({
      data: {
        jobId: old.jobId,
        engineerId: old.engineerId,
        date: todayYmd(),
        startTime: time,
        endTime: time,
        outcome: 'Booked',
        isReturn: true,
        workCarriedOut: old.workCarriedOut,
        officeOnlyNote: old.officeOnlyNote,
      },
    });

    await this.prisma.jobActivity.create({
      data: {
        jobId: old.jobId,
        actorName,
        kind: 'edit',
        message: 'Reopened job as return visit from mobile app',
      },
    });

    return created;
  }

  async saveAssetForm(
    jobId: number,
    assetId: number,
    body: {
      answers: (string | null)[];
      /** The same answers under the web certificate's name; either may be sent. */
      res?: (string | null)[];
      /** Extra fields, comments, tables and extras from the sheet, as the web's certificate builder reads them. */
      data?: { f?: Record<string, unknown>; cmt?: string; t?: Record<string, unknown>; x?: Record<string, unknown> };
      cname?: string;
      condition: string;
      remedialNotes?: string;
    },
    actorName: string,
  ) {
    const jobAsset = await this.prisma.jobAsset.findUnique({
      where: { jobId_assetId: { jobId, assetId } },
    });
    if (!jobAsset) throw new NotFoundException('Job asset not found');

    const answers = Array.isArray(body.answers) ? body.answers : Array.isArray(body.res) ? body.res : [];
    const hasFail = answers.some(isFail);
    const updated = await this.prisma.jobAsset.update({
      where: { id: jobAsset.id },
      data: {
        formStatus: hasFail ? 'REMEDIALS' : 'DONE',
        condition: body.condition,
        remedialNotes: body.remedialNotes?.trim() || null,
        // Kept whole, so the web's certificates (buildCert) get the sheet's fields and tables too.
        formDataJson: JSON.parse(
          JSON.stringify({ answers, res: answers, data: body.data ?? {}, ...(body.cname ? { cname: body.cname } : {}) }),
        ),
        completedBy: actorName,
        completedAt: new Date(),
      },
    });

    await this.prisma.jobActivity.create({
      data: {
        jobId,
        actorName,
        kind: 'doc',
        message: `Asset form saved (${hasFail ? 'Remedials noted' : 'Passed'})`,
      },
    });

    return updated;
  }

  async addMaterials(
    jobId: number,
    body: {
      engineerId?: number;
      items: {
        kind: 'van' | 'app';
        description: string;
        qty: number;
        unitCost: number;
        stockItemId?: number;
      }[];
    },
    actorName: string,
  ) {
    const job = await this.prisma.job.findUnique({ where: { id: jobId } });
    if (!job) throw new NotFoundException('Job not found');

    const createdLines: unknown[] = [];
    for (const item of body.items) {
      const unitSell = Number((item.unitCost * 1.2).toFixed(2));
      const line = await this.prisma.jobCostLine.create({
        data: {
          jobId,
          kind: item.kind,
          description: item.description,
          qty: item.qty,
          unitCost: item.unitCost,
          markupPct: 20,
          unitSell,
          stockItemId: item.stockItemId || null,
          engineerId: body.engineerId || null,
          addedBy: actorName,
        },
      });
      createdLines.push(line);

      if (item.kind === 'van' && item.stockItemId) {
        const stock = await this.prisma.stockItem.findUnique({
          where: { id: item.stockItemId },
        });
        if (stock) {
          await this.prisma.stockItem.update({
            where: { id: stock.id },
            data: { qty: Math.max(0, stock.qty - Math.round(item.qty)) },
          });
        }
      }
    }

    await this.prisma.jobActivity.create({
      data: {
        jobId,
        actorName,
        kind: 'edit',
        message: `Logged ${body.items.length} material line(s) from mobile app`,
      },
    });

    return createdLines;
  }

  async raisePo(
    jobId: number,
    body: {
      supplier: string;
      deliveryType: 'Collection' | 'Delivery';
      notes?: string;
      items: { description: string; qty: number; unitCost: number }[];
    },
    actorName: string,
  ) {
    const job = await this.prisma.job.findUnique({ where: { id: jobId } });
    if (!job) throw new NotFoundException('Job not found');
    if (!body.supplier || !body.items?.length) {
      throw new BadRequestException('Supplier and at least one item are required');
    }

    const total = body.items.reduce((sum, i) => sum + i.qty * i.unitCost, 0);
    const poNumber = `PO-${Math.floor(10000 + Math.random() * 89999)}`;

    const po = await this.prisma.purchaseOrder.create({
      data: {
        poNumber,
        jobId,
        supplier: body.supplier,
        description: body.items.map((i) => `${i.qty}x ${i.description}`).join(', '),
        qty: body.items.reduce((s, i) => s + Math.round(i.qty), 0),
        unitPrice: total,
        total,
        raisedBy: actorName,
        deliveryType: body.deliveryType,
        notes: body.notes?.trim() || null,
        fromApp: true,
        lines: {
          create: body.items.map((i) => ({
            description: i.description,
            qty: Math.round(i.qty),
            unitCost: i.unitCost,
          })),
        },
      },
      include: { lines: true },
    });

    await this.prisma.jobActivity.create({
      data: {
        jobId,
        actorName,
        kind: 'po',
        message: `Raised ${po.poNumber} with ${body.supplier} from mobile app`,
      },
    });

    return po;
  }

  async listClients() {
    const clients = await this.prisma.client.findMany({
      orderBy: { name: 'asc' },
      take: 100,
    });
    const docs = await this.prisma.recordDocument.findMany({
      where: { entityType: 'client', visibleToEngineers: true },
    });
    return clients.map((c) => ({
      id: c.id,
      name: c.name,
      docs: docs
        .filter((d) => d.entityId === c.id)
        .map((d) => ({ id: d.id, name: d.name, date: d.createdAt.toISOString().slice(0, 10) })),
    }));
  }

  async getMe(userId: number, explicitEngineerId?: number, role?: string) {
    const engineerId = await this.resolveEngineerId(userId, explicitEngineerId, role);
    const [engineer, stock, suppliers] = await Promise.all([
      this.prisma.engineer.findUnique({
        where: { id: engineerId },
      }),
      this.prisma.stockItem.findMany({
        where: { engineerId },
        orderBy: { name: 'asc' },
      }),
      this.prisma.supplier.findMany({
        orderBy: { name: 'asc' },
        take: 50,
      }),
    ]);

    return {
      engineer,
      vanStock: stock,
      suppliers,
    };
  }
}
