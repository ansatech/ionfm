import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { CreateSiteDto } from './dto/create-site.dto';
import { UpdateSiteDto } from './dto/update-site.dto';
import { SitesRepository } from './sites.repository';

/** Text fields that are stored as null when cleared. */
const OPTIONAL_TEXT = [
  'address',
  'postcode',
  'accessNotes',
  'openingHours',
  'contactName',
  'contactPhone',
  'contactEmail',
  'parkingNotes',
  'keysLocation',
] as const;

function tidy<T extends Partial<CreateSiteDto>>(dto: T): T {
  const out: Record<string, unknown> = { ...dto };
  if (typeof dto.name === 'string') out.name = dto.name.trim();
  for (const k of OPTIONAL_TEXT) {
    const v = dto[k];
    if (typeof v === 'string') out[k] = v.trim() || null;
  }
  if (typeof dto.postcode === 'string' && dto.postcode.trim()) out.postcode = dto.postcode.trim().toUpperCase();
  return out as T;
}

@Injectable()
export class SitesService {
  constructor(private readonly repo: SitesRepository) {}

  async list(clientId?: string) {
    const [sites, s] = await Promise.all([
      this.repo.findAll(clientId ? Number(clientId) : undefined),
      this.repo.summaries(),
    ]);
    return sites.map((site) => ({
      ...site,
      openJobs: s.openJobs.get(site.id) ?? 0,
      nextService: s.nextService.get(site.id) ?? null,
      overdueAssets: s.overdueAssets.get(site.id) ?? 0,
    }));
  }

  async get(id: number) {
    const site = await this.repo.findById(id);
    if (!site) throw new NotFoundException('Site not found');
    const [s, invoices] = await Promise.all([this.repo.summaries(id), this.repo.invoices(id)]);
    return {
      ...site,
      invoices,
      openJobs: s.openJobs.get(id) ?? 0,
      nextService: s.nextService.get(id) ?? null,
      overdueAssets: s.overdueAssets.get(id) ?? 0,
    };
  }

  private async assertNameFree(clientId: number, name: string, exceptId?: number) {
    const clash = await this.repo.findByName(clientId, name);
    if (clash && clash.id !== exceptId) {
      throw new ConflictException(`This client already has a site called ${clash.name}`);
    }
  }

  async create(dto: CreateSiteDto) {
    const data = tidy(dto);
    if (!data.name) throw new BadRequestException('A site needs a name');
    if (!(await this.repo.clientExists(data.clientId))) throw new NotFoundException('Client not found');
    await this.assertNameFree(data.clientId, data.name);
    return this.repo.create(data);
  }

  async update(id: number, dto: UpdateSiteDto) {
    const site = await this.repo.findById(id);
    if (!site) throw new NotFoundException('Site not found');
    const data = tidy(dto);
    if (data.name !== undefined) {
      if (!data.name) throw new BadRequestException('A site needs a name');
      await this.assertNameFree(site.clientId, data.name, id);
    }
    return this.repo.update(id, data);
  }
}
