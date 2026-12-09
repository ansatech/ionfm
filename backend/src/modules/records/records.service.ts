import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  CreateRecordContactDto,
  CreateRecordDocumentDto,
  UpdateRecordContactDto,
  UpdateRecordDocumentDto,
} from './dto/records.dto';
import { RecordsRepository } from './records.repository';

@Injectable()
export class RecordsService {
  constructor(private readonly repo: RecordsRepository) {}

  listContacts(entityType: string, entityId: number) {
    return this.repo.listContacts(entityType, entityId);
  }

  private async clearSiblingMainFor(
    entityType: string,
    entityId: number,
    mainFor: Record<string, boolean>,
    excludeId?: number,
  ) {
    const activeKeys = Object.keys(mainFor).filter((k) => mainFor[k]);
    if (!activeKeys.length) return;
    const siblings = await this.repo.listContacts(entityType, entityId);
    for (const s of siblings) {
      if (excludeId && s.id === excludeId) continue;
      const prev = ((s.mainForJson as Record<string, boolean> | null) || {});
      let changed = false;
      const next = { ...prev };
      for (const k of activeKeys) {
        if (next[k]) {
          next[k] = false;
          changed = true;
        }
      }
      if (changed) {
        await this.repo.updateContact(s.id, { mainForJson: next as Prisma.InputJsonValue });
      }
    }
  }

  async createContact(entityType: string, entityId: number, dto: CreateRecordContactDto) {
    const mainFor = (dto.mainForJson as Record<string, boolean> | undefined) || {};
    await this.clearSiblingMainFor(entityType, entityId, mainFor);
    return this.repo.createContact({
      entityType,
      entityId,
      name: dto.name.trim(),
      role: dto.role?.trim() || null,
      email: dto.email?.trim() || null,
      phone: dto.phone?.trim() || null,
      functionsJson: (dto.functionsJson || []) as Prisma.InputJsonValue,
      mainForJson: mainFor as Prisma.InputJsonValue,
    });
  }

  async updateContact(id: number, dto: UpdateRecordContactDto) {
    const existing = await this.repo.findContactById(id);
    if (!existing) throw new NotFoundException('Contact not found');
    if (dto.mainForJson) {
      await this.clearSiblingMainFor(
        existing.entityType,
        existing.entityId,
        dto.mainForJson as Record<string, boolean>,
        id,
      );
    }
    return this.repo.updateContact(id, {
      ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
      ...(dto.role !== undefined ? { role: dto.role } : {}),
      ...(dto.email !== undefined ? { email: dto.email } : {}),
      ...(dto.phone !== undefined ? { phone: dto.phone } : {}),
      ...(dto.functionsJson !== undefined
        ? { functionsJson: dto.functionsJson as Prisma.InputJsonValue }
        : {}),
      ...(dto.mainForJson !== undefined
        ? { mainForJson: dto.mainForJson as Prisma.InputJsonValue }
        : {}),
    });
  }

  async deleteContact(id: number) {
    const existing = await this.repo.findContactById(id);
    if (!existing) throw new NotFoundException('Contact not found');
    await this.repo.deleteContact(id);
    return { ok: true };
  }

  listDocuments(entityType: string, entityId: number) {
    return this.repo.listDocuments(entityType, entityId);
  }

  async listEngineerDocuments() {
    const [docs, clients, sites, assets] = await Promise.all([
      this.repo.listEngineerDocuments(),
      this.repo.findClientsLookup(),
      this.repo.findSitesLookup(),
      this.repo.findAssetsLookup(),
    ]);
    const clientMap = new Map(clients.map((c) => [c.id, c.name]));
    const siteMap = new Map(sites.map((s) => [s.id, `${s.client.name} — ${s.name}`]));
    const assetMap = new Map(assets.map((a) => [a.id, `${a.name} ${a.assetTag} — ${a.site.name}`]));
    return docs.map((d) => ({
      ...d,
      ownerLabel:
        d.entityType === 'client'
          ? clientMap.get(d.entityId) || `Client #${d.entityId}`
          : d.entityType === 'site'
            ? siteMap.get(d.entityId) || `Site #${d.entityId}`
            : d.entityType === 'asset'
              ? assetMap.get(d.entityId) || `Asset #${d.entityId}`
              : `${d.entityType} #${d.entityId}`,
    }));
  }

  createDocument(entityType: string, entityId: number, dto: CreateRecordDocumentDto, actorName: string) {
    return this.repo.createDocument({
      entityType,
      entityId,
      name: dto.name.trim(),
      category: dto.category || 'doc',
      mimeType: dto.mimeType || null,
      dataUrl: dto.dataUrl || null,
      expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
      visibleToEngineers: dto.visibleToEngineers ?? false,
      uploadedBy: actorName,
    });
  }

  async updateDocument(id: number, dto: UpdateRecordDocumentDto) {
    const existing = await this.repo.findDocumentById(id);
    if (!existing) throw new NotFoundException('Document not found');
    return this.repo.updateDocument(id, {
      ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
      ...(dto.category !== undefined ? { category: dto.category } : {}),
      ...(dto.expiresAt !== undefined
        ? { expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null }
        : {}),
      ...(dto.visibleToEngineers !== undefined
        ? { visibleToEngineers: dto.visibleToEngineers }
        : {}),
    });
  }

  async deleteDocument(id: number) {
    const existing = await this.repo.findDocumentById(id);
    if (!existing) throw new NotFoundException('Document not found');
    await this.repo.deleteDocument(id);
    return { ok: true };
  }
}
