import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ClientsRepository } from './clients.repository';
import { CreateClientDto } from './dto/create-client.dto';
import { UpdateClientDto } from './dto/update-client.dto';

@Injectable()
export class ClientsService {
  constructor(private readonly repo: ClientsRepository) {}

  /** Clients with their site and job counts, open jobs, money owed and main contact. */
  async list() {
    const [clients, s] = await Promise.all([this.repo.findAll(), this.repo.summaries()]);
    return clients.map((c) => ({
      ...c,
      openJobs: s.openJobs.get(c.id) ?? 0,
      owed: s.owed.get(c.id) ?? 0,
      overdue: s.overdue.get(c.id) ?? 0,
      mainContact: s.firstContact.get(c.id) ?? null,
    }));
  }

  async get(id: number) {
    const client = await this.repo.findById(id);
    if (!client) throw new NotFoundException('Client not found');
    const s = await this.repo.summaries(id);
    return { ...client, openJobs: s.openJobs.get(id) ?? 0, owed: s.owed.get(id) ?? 0, overdue: s.overdue.get(id) ?? 0 };
  }

  private async assertNameFree(name: string, exceptId?: number) {
    const clash = await this.repo.findByName(name.trim());
    if (clash && clash.id !== exceptId) throw new ConflictException(`There is already a client called ${clash.name}`);
  }

  async create(dto: CreateClientDto) {
    await this.assertNameFree(dto.name);
    return this.repo.create({ ...dto, name: dto.name.trim() });
  }

  async update(id: number, dto: UpdateClientDto) {
    if (!(await this.repo.findById(id))) throw new NotFoundException('Client not found');
    if (dto.name !== undefined) {
      if (!dto.name.trim()) throw new BadRequestException('A client needs a name');
      await this.assertNameFree(dto.name, id);
      dto.name = dto.name.trim();
    }
    return this.repo.update(id, dto);
  }
}
