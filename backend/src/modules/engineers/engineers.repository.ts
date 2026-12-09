import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

const OPEN_STATUSES = ['NEW', 'ALLOCATED', 'PROGRESS', 'PARTS'] as const;

const userSummary = { select: { id: true, email: true, role: true, isActive: true } } as const;

@Injectable()
export class EngineersRepository {
  constructor(private readonly prisma: PrismaService) {}

  findAll(isSubcontractor?: boolean) {
    return this.prisma.engineer.findMany({
      where: isSubcontractor !== undefined ? { isSubcontractor } : undefined,
      include: {
        absences: { orderBy: { date: 'desc' } },
        stockItems: { orderBy: { name: 'asc' } },
        user: userSummary,
        _count: { select: { assignments: true, visits: true, subInvoices: true } },
      },
      orderBy: [{ isSubcontractor: 'asc' }, { name: 'asc' }],
    });
  }

  findById(id: number) {
    return this.prisma.engineer.findUnique({
      where: { id },
      include: {
        absences: { orderBy: { date: 'desc' } },
        stockItems: { orderBy: { name: 'asc' } },
        user: userSummary,
        visits: {
          orderBy: [{ date: 'desc' }, { startTime: 'desc' }],
          include: {
            job: {
              select: {
                id: true,
                jobNumber: true,
                name: true,
                status: true,
                client: { select: { id: true, name: true } },
                site: { select: { id: true, name: true } },
              },
            },
          },
        },
        subInvoices: { orderBy: { issuedAt: 'desc' } },
        _count: { select: { assignments: true, visits: true, subInvoices: true } },
      },
    });
  }

  findCode(code: string) {
    return this.prisma.engineer.findUnique({ where: { code }, select: { id: true } });
  }

  /** Distinct open jobs each engineer is on, by assignment or visit. */
  async openJobCounts() {
    const [assigned, visited] = await Promise.all([
      this.prisma.jobAssignment.findMany({
        where: { job: { status: { in: [...OPEN_STATUSES] } } },
        select: { engineerId: true, jobId: true },
      }),
      this.prisma.jobVisit.findMany({
        where: { job: { status: { in: [...OPEN_STATUSES] } } },
        select: { engineerId: true, jobId: true },
      }),
    ]);
    const map = new Map<number, Set<number>>();
    for (const r of [...assigned, ...visited]) {
      if (!map.has(r.engineerId)) map.set(r.engineerId, new Set());
      map.get(r.engineerId)!.add(r.jobId);
    }
    return map;
  }

  /** Invoices still to approve, per subcontractor. */
  async invoicesToApprove() {
    const rows = await this.prisma.subcontractorInvoice.groupBy({
      by: ['engineerId'],
      where: { status: 'Logged' },
      _count: { _all: true },
    });
    return new Map(rows.map((r) => [r.engineerId, r._count._all]));
  }

  jobsByIds(ids: number[]) {
    return this.prisma.job.findMany({
      where: { id: { in: ids } },
      select: { id: true, jobNumber: true, name: true },
    });
  }

  jobByNumber(jobNumber: number) {
    return this.prisma.job.findUnique({ where: { jobNumber }, select: { id: true } });
  }

  create(data: Prisma.EngineerCreateInput) {
    return this.prisma.engineer.create({ data });
  }

  update(id: number, data: Prisma.EngineerUpdateInput) {
    return this.prisma.engineer.update({ where: { id }, data });
  }

  delete(id: number) {
    return this.prisma.engineer.delete({ where: { id } });
  }

  createAbsence(engineerId: number, data: Omit<Prisma.EngineerAbsenceUncheckedCreateInput, 'engineerId'>) {
    return this.prisma.engineerAbsence.create({ data: { ...data, engineerId } });
  }

  deleteAbsence(engineerId: number, absenceId: number) {
    return this.prisma.engineerAbsence.deleteMany({ where: { id: absenceId, engineerId } });
  }

  createSubInvoice(data: Prisma.SubcontractorInvoiceUncheckedCreateInput) {
    return this.prisma.subcontractorInvoice.create({ data });
  }

  findSubInvoice(engineerId: number, id: number) {
    return this.prisma.subcontractorInvoice.findFirst({ where: { id, engineerId } });
  }

  findSubInvoiceByNumber(engineerId: number, invoiceNumber: string) {
    return this.prisma.subcontractorInvoice.findFirst({
      where: { engineerId, invoiceNumber: { equals: invoiceNumber, mode: 'insensitive' } },
    });
  }

  updateSubInvoice(id: number, data: Prisma.SubcontractorInvoiceUpdateInput) {
    return this.prisma.subcontractorInvoice.update({ where: { id }, data });
  }
}
