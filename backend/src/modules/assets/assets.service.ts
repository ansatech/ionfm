import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateAssetDto } from './dto/create-asset.dto';
import { AssetsRepository } from './assets.repository';

@Injectable()
export class AssetsService {
  constructor(private readonly repo: AssetsRepository) {}

  list(status?: string, q?: string) {
    return this.repo.findAll(status, q);
  }

  create(dto: CreateAssetDto) {
    const interval = dto.ppmIntervalDays ?? 180;
    const nextDue = dto.nextServiceDue
      ? new Date(dto.nextServiceDue)
      : new Date(Date.now() + interval * 86400000);

    return this.repo.create({
      site: { connect: { id: dto.siteId } },
      assetTag: dto.assetTag.trim().toUpperCase(),
      name: dto.name.trim(),
      category: dto.category.trim(),
      manufacturer: dto.manufacturer?.trim() || null,
      model: dto.model?.trim() || null,
      serialNumber: dto.serialNumber?.trim() || null,
      location: dto.location?.trim() || null,
      status: dto.status || 'COMPLIANT',
      ppmIntervalDays: interval,
      nextServiceDue: nextDue,
    });
  }

  update(id: number, dto: Partial<CreateAssetDto>) {
    return this.repo.update(id, {
      ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
      ...(dto.category !== undefined ? { category: dto.category.trim() } : {}),
      ...(dto.location !== undefined ? { location: dto.location?.trim() || null } : {}),
      ...(dto.status !== undefined ? { status: dto.status } : {}),
      ...(dto.ppmIntervalDays !== undefined ? { ppmIntervalDays: dto.ppmIntervalDays } : {}),
      ...(dto.nextServiceDue !== undefined
        ? { nextServiceDue: dto.nextServiceDue ? new Date(dto.nextServiceDue) : null }
        : {}),
    });
  }

  async remove(id: number) {
    await this.repo.delete(id);
    return { ok: true };
  }

  async logPpmJob(id: number, actorName: string) {
    const asset = await this.repo.findById(id);
    if (!asset) throw new NotFoundException('Asset not found');
    const nextNo = (await this.repo.getMaxJobNumber()) + 1;

    const job = await this.repo.createPpmJob({
      jobNumber: nextNo,
      type: 'SERVICE',
      name: `PPM: ${asset.name} (${asset.assetTag})`,
      description: `Scheduled PPM inspection for ${asset.name} at ${asset.location || asset.site.name}`,
      category: asset.category,
      client: { connect: { id: asset.site.clientId } },
      site: { connect: { id: asset.siteId } },
      status: 'NEW',
      autoLogged: true,
      targetAt: asset.nextServiceDue || new Date(Date.now() + 14 * 86400000),
      activities: {
        create: {
          actorName,
          kind: 'created',
          message: `Auto-logged PPM job from asset ${asset.assetTag}`,
        },
      },
    });

    return job;
  }
}
