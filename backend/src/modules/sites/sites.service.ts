import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateSiteDto } from './dto/create-site.dto';
import { UpdateSiteDto } from './dto/update-site.dto';
import { SitesRepository } from './sites.repository';

@Injectable()
export class SitesService {
  constructor(private readonly repo: SitesRepository) {}

  list(clientId?: string) {
    return this.repo.findAll(clientId ? Number(clientId) : undefined);
  }

  async get(id: number) {
    const site = await this.repo.findById(id);
    if (!site) throw new NotFoundException('Site not found');
    return site;
  }

  create(dto: CreateSiteDto) {
    return this.repo.create(dto);
  }

  update(id: number, dto: UpdateSiteDto) {
    return this.repo.update(id, dto);
  }
}
