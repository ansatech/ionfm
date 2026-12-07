import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateSiteDto } from './dto/create-site.dto';
import { UpdateSiteDto } from './dto/update-site.dto';

@Injectable()
export class SitesRepository {
  constructor(private readonly prisma: PrismaService) {}

  findAll(clientId?: number) {
    return this.prisma.site.findMany({
      where: clientId ? { clientId } : undefined,
      include: {
        client: { select: { id: true, name: true } },
        _count: { select: { jobs: true } },
      },
      orderBy: { name: 'asc' },
    });
  }

  findById(id: number) {
    return this.prisma.site.findUnique({
      where: { id },
      include: {
        client: true,
        assets: { orderBy: { name: 'asc' } },
        forms: { orderBy: { issuedAt: 'desc' } },
        jobs: {
          orderBy: { jobNumber: 'desc' },
          take: 25,
          include: { assignments: { include: { engineer: true } } },
        },
      },
    });
  }

  create(dto: CreateSiteDto) {
    return this.prisma.site.create({
      data: dto,
      include: { client: { select: { id: true, name: true } } },
    });
  }

  update(id: number, dto: UpdateSiteDto) {
    return this.prisma.site.update({
      where: { id },
      data: dto,
      include: { client: { select: { id: true, name: true } } },
    });
  }
}
