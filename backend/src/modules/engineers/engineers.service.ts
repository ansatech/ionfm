import { Injectable } from '@nestjs/common';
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

  addAbsence(id: number, dto: CreateAbsenceDto) {
    return this.repo.createAbsence(id, dto);
  }

  removeAbsence(id: number, absenceId: number) {
    return this.repo.deleteAbsence(id, absenceId);
  }
}
