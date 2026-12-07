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
