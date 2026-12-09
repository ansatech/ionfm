import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class RecordsRepository {
  constructor(private readonly prisma: PrismaService) {}

  listContacts(entityType: string, entityId: number) {
    return this.prisma.recordContact.findMany({
      where: { entityType, entityId },
      orderBy: { id: 'asc' },
    });
  }

  findContactById(id: number) {
    return this.prisma.recordContact.findUnique({ where: { id } });
  }

  createContact(data: Prisma.RecordContactCreateInput) {
    return this.prisma.recordContact.create({ data });
  }

  updateContact(id: number, data: Prisma.RecordContactUpdateInput) {
    return this.prisma.recordContact.update({ where: { id }, data });
  }

  deleteContact(id: number) {
    return this.prisma.recordContact.delete({ where: { id } });
  }

  listDocuments(entityType: string, entityId: number) {
    return this.prisma.recordDocument.findMany({
      where: { entityType, entityId },
      orderBy: { createdAt: 'desc' },
    });
  }

  listEngineerDocuments() {
    return this.prisma.recordDocument.findMany({
      // Staff and subcontractor files are shown in the app another way, never to every engineer.
      where: { visibleToEngineers: true, entityType: { in: ['client', 'site'] } },
      orderBy: { createdAt: 'desc' },
    });
  }

  findDocumentById(id: number) {
    return this.prisma.recordDocument.findUnique({ where: { id } });
  }

  createDocument(data: Prisma.RecordDocumentCreateInput) {
    return this.prisma.recordDocument.create({ data });
  }

  updateDocument(id: number, data: Prisma.RecordDocumentUpdateInput) {
    return this.prisma.recordDocument.update({ where: { id }, data });
  }

  deleteDocument(id: number) {
    return this.prisma.recordDocument.delete({ where: { id } });
  }

  findClientsLookup() {
    return this.prisma.client.findMany({ select: { id: true, name: true } });
  }

  findSitesLookup() {
    return this.prisma.site.findMany({
      select: { id: true, name: true, clientId: true, client: { select: { name: true } } },
    });
  }

  findAssetsLookup() {
    return this.prisma.siteAsset.findMany({
      select: { id: true, name: true, assetTag: true, site: { select: { name: true } } },
    });
  }
}
