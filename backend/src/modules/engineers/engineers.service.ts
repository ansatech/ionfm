import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { CreateAbsenceDto } from './dto/create-absence.dto';
import { CreateEngineerDto } from './dto/create-engineer.dto';
import { UpdateEngineerDto } from './dto/update-engineer.dto';
import { EngineersRepository } from './engineers.repository';

@Injectable()
export class EngineersService {
  constructor(private readonly repo: EngineersRepository) {}

  list(subcontractors?: string) {
    const filter =
      subcontractors === 'true' ? true : subcontractors === 'false' ? false : undefined;
    return this.repo.findAll(filter);
  }

  get(id: number) {
    return this.repo.findById(id);
  }

  create(dto: CreateEngineerDto) {
    return this.repo.create(dto);
  }

  update(id: number, dto: UpdateEngineerDto) {
    return this.repo.update(id, dto);
  }

  async addAbsence(id: number, dto: CreateAbsenceDto) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dto.date)) throw new BadRequestException('date must be YYYY-MM-DD');
    const hm = /^([01]\d|2[0-3]):[0-5]\d$|^24:00$/;
    if (!dto.startTime !== !dto.endTime) throw new BadRequestException('Give both a start and an end time, or neither');
    if (dto.startTime && dto.endTime) {
      if (!hm.test(dto.startTime) || !hm.test(dto.endTime)) throw new BadRequestException('Times must be HH:MM');
      if (dto.endTime <= dto.startTime) throw new BadRequestException('The end time must be after the start time');
    }
    if (!(await this.repo.findById(id))) throw new NotFoundException('Engineer not found');
    return this.repo.createAbsence(id, dto);
  }

  removeAbsence(id: number, absenceId: number) {
    return this.repo.deleteAbsence(id, absenceId);
  }
}
