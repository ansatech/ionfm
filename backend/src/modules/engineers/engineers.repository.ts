import { Injectable } from '@nestjs/common';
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
    return this.prisma.engineer.create({
      data: { ...dto, code: dto.code.trim().toUpperCase() },
    });
  }

  update(id: number, dto: UpdateEngineerDto) {
    return this.prisma.engineer.update({ where: { id }, data: dto });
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
