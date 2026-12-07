import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateAbsenceDto } from './dto/create-absence.dto';
import { CreateEngineerDto } from './dto/create-engineer.dto';
import { UpdateEngineerDto } from './dto/update-engineer.dto';

@Injectable()
export class EngineersRepository {
  constructor(private readonly prisma: PrismaService) {}

  findAll(isSubcontractor?: boolean) {
    return this.prisma.engineer.findMany({
      where: isSubcontractor !== undefined ? { isSubcontractor } : undefined,
      include: {
        absences: { orderBy: { date: 'desc' } },
        stockItems: { orderBy: { name: 'asc' } },
        _count: { select: { assignments: true, visits: true } },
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
        visits: {
          take: 25,
          orderBy: { date: 'desc' },
          include: { job: { select: { id: true, jobNumber: true, name: true } } },
        },
        _count: { select: { assignments: true, visits: true } },
      },
    });
  }

  create(dto: CreateEngineerDto) {
    const { qualsJson, kitJson, permissionsJson, ...rest } = dto;
    return this.prisma.engineer.create({
      data: {
        ...rest,
        code: dto.code.trim().toUpperCase(),
        ...(qualsJson !== undefined ? { qualsJson: qualsJson as Prisma.InputJsonValue } : {}),
        ...(kitJson !== undefined ? { kitJson: kitJson as Prisma.InputJsonValue } : {}),
        ...(permissionsJson !== undefined
          ? { permissionsJson: permissionsJson as Prisma.InputJsonValue }
          : {}),
      },
    });
  }

  update(id: number, dto: UpdateEngineerDto) {
    const { qualsJson, kitJson, permissionsJson, ...rest } = dto;
    return this.prisma.engineer.update({
      where: { id },
      data: {
        ...rest,
        ...(qualsJson !== undefined ? { qualsJson: qualsJson as Prisma.InputJsonValue } : {}),
        ...(kitJson !== undefined ? { kitJson: kitJson as Prisma.InputJsonValue } : {}),
        ...(permissionsJson !== undefined
          ? { permissionsJson: permissionsJson as Prisma.InputJsonValue }
          : {}),
      },
    });
  }

  createAbsence(engineerId: number, dto: CreateAbsenceDto) {
    return this.prisma.engineerAbsence.create({
      data: { ...dto, engineerId },
    });
  }

  deleteAbsence(engineerId: number, absenceId: number) {
    return this.prisma.engineerAbsence.deleteMany({
      where: { id: absenceId, engineerId },
    });
  }
}
