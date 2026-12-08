import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateClientDto } from './dto/create-client.dto';
import { UpdateClientDto } from './dto/update-client.dto';

@Injectable()
export class ClientsRepository {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.client.findMany({
      include: { _count: { select: { sites: true, jobs: true } } },
      orderBy: { name: 'asc' },
    });
  }

  /** Per-client figures for the list: open jobs, money owed and overdue, and the first contact. */
  async summaries(clientId?: number) {
    const where = clientId ? { clientId } : {};
    const [open, owed, overdue, contacts] = await Promise.all([
      this.prisma.job.groupBy({
        by: ['clientId'],
        where: { ...where, type: { not: 'QUOTE' }, status: { in: ['NEW', 'ALLOCATED', 'PROGRESS', 'PARTS'] } },
        _count: true,
      }),
      this.prisma.invoice.groupBy({ by: ['clientId'], where: { ...where, status: 'SENT' }, _sum: { total: true } }),
      this.prisma.invoice.groupBy({
        by: ['clientId'],
        where: { ...where, status: 'SENT', dueDate: { lt: new Date() } },
        _sum: { total: true },
      }),
      this.prisma.recordContact.findMany({
        where: { entityType: 'client', ...(clientId ? { entityId: clientId } : {}) },
        orderBy: { id: 'asc' },
        select: { entityId: true, name: true, role: true, email: true, phone: true },
      }),
    ]);
    const firstContact = new Map<number, (typeof contacts)[number]>();
    for (const c of contacts) if (!firstContact.has(c.entityId)) firstContact.set(c.entityId, c);
    return {
      openJobs: new Map(open.map((o) => [o.clientId, o._count])),
      owed: new Map(owed.map((o) => [o.clientId, o._sum.total ?? 0])),
      overdue: new Map(overdue.map((o) => [o.clientId, o._sum.total ?? 0])),
      firstContact,
    };
  }

  findByName(name: string) {
    return this.prisma.client.findFirst({ where: { name: { equals: name, mode: 'insensitive' } } });
  }

  findById(id: number) {
    return this.prisma.client.findUnique({
      where: { id },
      include: {
        sites: { orderBy: { name: 'asc' } },
        jobs: {
          take: 30,
          orderBy: { jobNumber: 'desc' },
          include: { site: { select: { id: true, name: true } } },
        },
        quotes: { take: 20, orderBy: { createdAt: 'desc' } },
        invoices: { take: 20, orderBy: { createdAt: 'desc' } },
        _count: { select: { sites: true, jobs: true } },
      },
    });
  }

  create(dto: CreateClientDto) {
    return this.prisma.client.create({ data: dto });
  }

  update(id: number, dto: UpdateClientDto) {
    return this.prisma.client.update({ where: { id }, data: dto });
  }
}
