import { Injectable } from '@nestjs/common';
import { CreateFormDto } from './dto/create-form.dto';
import { FormsRepository } from './forms.repository';

@Injectable()
export class FormsService {
  constructor(private readonly repo: FormsRepository) {}

  list(q?: string) {
    return this.repo.findAll(q);
  }

  async create(dto: CreateFormDto, actorName: string) {
    const count = await this.repo.count();
    const certNumber = `CERT-${5000 + count + 1}`;
    return this.repo.create({
      certNumber,
      formType: dto.formType.trim(),
      site: { connect: { id: dto.siteId } },
      ...(dto.jobId ? { job: { connect: { id: dto.jobId } } } : {}),
      engineer: dto.engineer?.trim() || actorName,
      status: dto.status || 'PASSED',
      notes: dto.notes?.trim() || null,
      expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : new Date(Date.now() + 365 * 86400000),
    });
  }

  update(id: number, body: { status?: string; notes?: string }) {
    return this.repo.update(id, {
      ...(body.status !== undefined ? { status: body.status } : {}),
      ...(body.notes !== undefined ? { notes: body.notes } : {}),
    });
  }

  async remove(id: number) {
    await this.repo.delete(id);
    return { ok: true };
  }
}
