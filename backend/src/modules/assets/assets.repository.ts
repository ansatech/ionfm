import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { OPEN_STATUSES } from './asset-types';

/** RecordDocument entity types for an asset's files. */
export const ASSET_DOCS = 'asset';
export const ASSET_PHOTOS = 'assetPhoto';

const siteSelect = {
  id: true,
  name: true,
  address: true,
  postcode: true,
  clientId: true,
  client: { select: { id: true, name: true } },
} satisfies Prisma.SiteSelect;

/** What the list needs from each job the asset is on. */
const jobAssetSelect = {
  id: true,
  completedAt: true,
  completedBy: true,
  formStatus: true,
  remedialNotes: true,
  job: { select: { id: true, jobNumber: true, status: true, type: true } },
} satisfies Prisma.JobAssetSelect;

/** An open job as the asset screens show it: booked, awaiting PO or not booked yet. */
export const openJobSelect = {
  id: true,
  jobNumber: true,
  siteId: true,
  type: true,
  category: true,
  autoLogged: true,
  awaitingPo: true,
  scheduledAt: true,
  visits: { select: { date: true }, orderBy: { date: 'asc' } },
  jobAssets: { select: { assetId: true } },
} satisfies Prisma.JobSelect;

export type OpenJob = Prisma.JobGetPayload<{ select: typeof openJobSelect }>;

@Injectable()
export class AssetsRepository {
  constructor(private readonly prisma: PrismaService) {}

  findAll(where: Prisma.SiteAssetWhereInput = {}) {
    return this.prisma.siteAsset.findMany({
      where,
      include: {
        site: { select: siteSelect },
        jobAssets: { select: jobAssetSelect, orderBy: { id: 'desc' } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  findById(id: number) {
    return this.prisma.siteAsset.findUnique({
      where: { id },
      include: {
        site: { select: siteSelect },
        jobAssets: {
          select: {
            ...jobAssetSelect,
            engineerNote: true,
            condition: true,
            job: {
              select: {
                id: true,
                jobNumber: true,
                status: true,
                subStatus: true,
                type: true,
                name: true,
                description: true,
                autoLogged: true,
                createdAt: true,
                targetAt: true,
                completedAt: true,
                visits: { select: { date: true }, orderBy: { date: 'asc' } },
              },
            },
          },
          orderBy: { id: 'desc' },
        },
      },
    });
  }

  findByTag(tag: string) {
    return this.prisma.siteAsset.findFirst({
      where: { assetTag: { equals: tag, mode: 'insensitive' } },
      select: { id: true },
    });
  }

  findSimple(ids: number[]) {
    return this.prisma.siteAsset.findMany({
      where: { id: { in: ids } },
      include: { site: { select: siteSelect } },
    });
  }

  /** Assets with a next service date, for grouping PPM jobs. */
  findWithNextService(where: Prisma.SiteAssetWhereInput) {
    return this.prisma.siteAsset.findMany({
      where: { AND: [where, { nextServiceDue: { not: null } }] },
      include: { site: { select: siteSelect } },
      orderBy: { nextServiceDue: 'asc' },
    });
  }

  allTags() {
    return this.prisma.siteAsset.findMany({ select: { assetTag: true } });
  }

  /** Open, non-quote jobs that can cover an asset, optionally on given sites. */
  openJobs(siteIds?: number[]) {
    return this.prisma.job.findMany({
      where: {
        status: { in: [...OPEN_STATUSES] },
        type: { not: 'QUOTE' },
        ...(siteIds ? { siteId: { in: siteIds } } : {}),
      },
      select: openJobSelect,
    });
  }

  /** Photos without their data, newest first. */
  photos(assetIds?: number[]) {
    return this.prisma.recordDocument.findMany({
      where: { entityType: ASSET_PHOTOS, ...(assetIds ? { entityId: { in: assetIds } } : {}) },
      select: { id: true, entityId: true, name: true, mimeType: true, uploadedBy: true, createdAt: true },
      orderBy: { id: 'desc' },
    });
  }

  photo(assetId: number, docId: number) {
    return this.prisma.recordDocument.findFirst({
      where: { id: docId, entityId: assetId, entityType: ASSET_PHOTOS },
    });
  }

  addPhoto(assetId: number, p: { name: string; mimeType: string | null; dataUrl: string }, by: string) {
    return this.prisma.recordDocument.create({
      data: {
        entityType: ASSET_PHOTOS,
        entityId: assetId,
        name: p.name,
        category: p.mimeType?.startsWith('video') ? 'video' : 'photo',
        mimeType: p.mimeType,
        dataUrl: p.dataUrl,
        uploadedBy: by,
      },
      select: { id: true, entityId: true, name: true, mimeType: true, uploadedBy: true, createdAt: true },
    });
  }

  deletePhoto(id: number) {
    return this.prisma.recordDocument.delete({ where: { id } });
  }

  jobAsset(assetId: number, jobAssetId: number) {
    return this.prisma.jobAsset.findFirst({
      where: { id: jobAssetId, assetId },
      include: {
        job: {
          select: {
            jobNumber: true,
            name: true,
            description: true,
            orderRef: true,
            poNumber: true,
            client: { select: { name: true } },
            site: { select: { name: true, address: true, postcode: true } },
            visits: {
              select: {
                date: true,
                arrivedAt: true,
                leftAt: true,
                customerName: true,
                customerPosition: true,
                outcome: true,
              },
              orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
            },
          },
        },
      },
    });
  }

  create(data: Prisma.SiteAssetCreateInput) {
    return this.prisma.siteAsset.create({ data });
  }

  update(id: number, data: Prisma.SiteAssetUpdateInput) {
    return this.prisma.siteAsset.update({ where: { id }, data });
  }

  /** Delete the asset and the files kept against it. */
  delete(id: number) {
    return this.prisma.$transaction([
      this.prisma.recordDocument.deleteMany({
        where: { entityType: { in: [ASSET_DOCS, ASSET_PHOTOS] }, entityId: id },
      }),
      this.prisma.siteAsset.delete({ where: { id } }),
    ]);
  }

  async getMaxJobNumber(): Promise<number> {
    const agg = await this.prisma.job.aggregate({ _max: { jobNumber: true } });
    return agg._max.jobNumber || 4100;
  }

  createJob(data: Prisma.JobCreateInput) {
    return this.prisma.job.create({ data, select: { id: true, jobNumber: true } });
  }
}
