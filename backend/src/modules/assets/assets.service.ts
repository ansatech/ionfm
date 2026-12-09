import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DAY, PPM_LEAD_DAYS, catOfType, formResult, freqLabel } from './asset-types';
import { AssetsRepository, OpenJob } from './assets.repository';
import { AssetMediaDto, CreateAssetDto, UpdateAssetDto } from './dto/create-asset.dto';

type AssetRow = Awaited<ReturnType<AssetsRepository['findAll']>>[number];
type SiteLite = AssetRow['site'];
type PhotoLite = Awaited<ReturnType<AssetsRepository['photos']>>[number];
type AssetLike = { id: number; siteId: number; category: string; nextServiceDue: Date | null };

const MAX_MEDIA_CHARS = 15 * 1024 * 1024;
const trimOrNull = (s: string | null | undefined) => (s == null ? null : s.trim() || null);
const dateOrNull = (s: string | null | undefined) => {
  if (!s) return null;
  // A plain date is kept at midday UTC, so it reads as the same day in any timezone.
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(s) ? `${s}T12:00:00Z` : s);
  if (Number.isNaN(+d)) throw new BadRequestException(`Not a date: ${s}`);
  return d;
};
const ymd = (d: Date) => d.toISOString().slice(0, 10);
const dmy = (d: Date) =>
  `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getFullYear()).slice(2)}`;

@Injectable()
export class AssetsService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger('AssetsService');
  private timer: NodeJS.Timeout | null = null;

  constructor(private readonly repo: AssetsRepository) {}

  /**
   * PPM jobs auto-log 14 days before an asset's service is due. Set PPM_AUTO_LOG=true to run this
   * every hour; it is off by default so a deploy never creates jobs unasked.
   */
  onModuleInit() {
    if (process.env.PPM_AUTO_LOG !== 'true') return;
    const run = () =>
      this.autoLogPpm().catch((e: unknown) => this.log.error(`PPM auto-log failed: ${(e as Error).message}`));
    this.timer = setInterval(run, 60 * 60_000);
    setTimeout(run, 60_000).unref();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  /* ---------- reading ---------- */

  /** The open job covering an asset: one it is on, or a PPM job for its category at its site. */
  private coverOf(a: AssetLike, jobs: OpenJob[]) {
    const cat = catOfType(a.category).toLowerCase();
    const here = jobs.filter((j) => j.siteId === a.siteId);
    return (
      here.find((j) => j.jobAssets.some((x) => x.assetId === a.id)) ??
      here.find((j) => j.type === 'SERVICE' && j.category.toLowerCase().includes(cat)) ??
      null
    );
  }

  /** The open job as the asset tag shows it (the prototype's ajTag). */
  private openJobInfo(j: OpenJob | null) {
    if (!j) return null;
    const today = ymd(new Date());
    const next = j.visits.find((v) => v.date >= today) ?? j.visits[j.visits.length - 1];
    const booked = next ? next.date : j.scheduledAt ? ymd(j.scheduledAt) : null;
    return { jobNumber: j.jobNumber, auto: j.autoLogged, awaitingPo: j.awaitingPo, bookedOn: booked };
  }

  /** The photo shown for the asset: the one picked, else the newest still image. */
  private mainPhoto(mainPhotoId: number | null, photos: PhotoLite[]) {
    const img = photos.filter((p) => !p.mimeType?.startsWith('video'));
    return (img.find((p) => p.id === mainPhotoId) ?? img[0])?.id ?? null;
  }

  private shape(a: AssetRow, jobs: OpenJob[], photos: PhotoLite[]) {
    const { jobAssets, partsJson, mainPhotoId, ...rest } = a;
    const done = jobAssets.filter((x) => x.completedAt).sort((p, q) => +q.completedAt! - +p.completedAt!);
    const last = done[0];
    return {
      ...rest,
      parts: Array.isArray(partsJson) ? partsJson : [],
      mainPhotoId: this.mainPhoto(mainPhotoId, photos),
      photoCount: photos.length,
      frequency: freqLabel(a.ppmIntervalDays),
      formsDone: done.length,
      lastResult: last
        ? {
            at: last.completedAt,
            jobNumber: last.job.jobNumber,
            by: last.completedBy,
            result: formResult(last.formStatus),
            notes: last.remedialNotes,
          }
        : null,
      openJob: this.openJobInfo(this.coverOf(a, jobs)),
    };
  }

  async list(status?: string, q?: string) {
    const where: Prisma.SiteAssetWhereInput = {};
    if (status && status !== 'ALL') where.status = status;
    if (q?.trim()) {
      const s = q.trim();
      where.OR = [
        { assetTag: { contains: s, mode: 'insensitive' } },
        { name: { contains: s, mode: 'insensitive' } },
        { category: { contains: s, mode: 'insensitive' } },
        { site: { name: { contains: s, mode: 'insensitive' } } },
      ];
    }
    const [assets, jobs, photos] = await Promise.all([
      this.repo.findAll(where),
      this.repo.openJobs(),
      this.repo.photos(),
    ]);
    const byAsset = new Map<number, PhotoLite[]>();
    photos.forEach((p) => byAsset.set(p.entityId, [...(byAsset.get(p.entityId) ?? []), p]));
    return assets.map((a) => this.shape(a, jobs, byAsset.get(a.id) ?? []));
  }

  async get(id: number) {
    const a = await this.repo.findById(id);
    if (!a) throw new NotFoundException('Asset not found');
    const [jobs, photos] = await Promise.all([this.repo.openJobs([a.siteId]), this.repo.photos([a.id])]);
    const row = this.shape(a as unknown as AssetRow, jobs, photos);
    const history = a.jobAssets
      .filter((x) => x.completedAt)
      .sort((p, q) => +q.completedAt! - +p.completedAt!)
      .map((x) => ({
        id: x.id,
        at: x.completedAt,
        jobNumber: x.job.jobNumber,
        by: x.completedBy,
        result: formResult(x.formStatus),
        notes: x.remedialNotes,
        condition: x.condition,
      }));
    const jobRows = a.jobAssets.map((x) => {
      const j = x.job;
      const visit = j.visits[j.visits.length - 1]?.date;
      return {
        jobNumber: j.jobNumber,
        name: j.name,
        description: j.description,
        status: j.status,
        subStatus: j.subStatus,
        type: j.type,
        autoLogged: j.autoLogged,
        date: x.completedAt ?? j.completedAt ?? (visit ? new Date(`${visit}T12:00:00`) : null) ?? j.targetAt ?? j.createdAt,
      };
    });
    const notes = a.jobAssets
      .filter((x) => x.engineerNote?.trim())
      .map((x) => ({ jobNumber: x.job.jobNumber, text: x.engineerNote!.trim() }));
    return { ...row, history, jobs: jobRows, notes, photos };
  }

  async findByTag(tag: string) {
    const a = await this.repo.findByTag(tag.trim());
    if (!a) throw new NotFoundException('Asset not found');
    return a;
  }

  /** The next free asset number: one past the highest A-number, A901 at least. */
  async nextTag() {
    const tags = await this.repo.allTags();
    const max = Math.max(900, ...tags.map((t) => /^A(\d+)$/i.exec(t.assetTag)?.[1]).filter(Boolean).map(Number));
    return { assetTag: `A${max + 1}` };
  }

  async photoFile(assetId: number, docId: number) {
    const p = await this.repo.photo(assetId, docId);
    const m = p?.dataUrl && /^data:([^;,]+)?(;base64)?,(.*)$/s.exec(p.dataUrl);
    if (!p || !m) throw new NotFoundException('Photo not found');
    const body = m[2] ? Buffer.from(m[3], 'base64') : Buffer.from(decodeURIComponent(m[3]));
    return { type: m[1] || p.mimeType || 'application/octet-stream', body, name: p.name };
  }

  /** The finished form behind a service in the asset's history, for its certificate. */
  async certificate(assetId: number, jobAssetId: number) {
    const ja = await this.repo.jobAsset(assetId, jobAssetId);
    if (!ja || !ja.completedAt) throw new NotFoundException('Certificate not found');
    return ja;
  }

  /* ---------- writing ---------- */

  private checkMedia(m: AssetMediaDto) {
    if (!/^data:[^,]*,/.test(m.dataUrl)) throw new BadRequestException('The file must be a data: URL');
    if (m.dataUrl.length > MAX_MEDIA_CHARS) throw new BadRequestException('The file is too large');
  }

  private fields(dto: UpdateAssetDto): Prisma.SiteAssetUpdateInput {
    const has = <K extends keyof UpdateAssetDto>(k: K) => dto[k] !== undefined;
    return {
      ...(has('siteId') ? { site: { connect: { id: dto.siteId } } } : {}),
      ...(has('assetTag') && dto.assetTag!.trim() ? { assetTag: dto.assetTag!.trim().toUpperCase() } : {}),
      ...(has('name') ? { name: dto.name!.trim() } : {}),
      ...(has('category') ? { category: dto.category!.trim() } : {}),
      ...(has('manufacturer') ? { manufacturer: trimOrNull(dto.manufacturer) } : {}),
      ...(has('model') ? { model: trimOrNull(dto.model) } : {}),
      ...(has('serialNumber') ? { serialNumber: trimOrNull(dto.serialNumber) } : {}),
      ...(has('location') ? { location: trimOrNull(dto.location) } : {}),
      ...(has('status') ? { status: dto.status } : {}),
      ...(has('condition') ? { condition: trimOrNull(dto.condition) } : {}),
      ...(has('description') ? { description: trimOrNull(dto.description) } : {}),
      ...(has('ppmIntervalDays') ? { ppmIntervalDays: dto.ppmIntervalDays } : {}),
      ...(has('lastServiceAt') ? { lastServiceAt: dateOrNull(dto.lastServiceAt) } : {}),
      ...(has('nextServiceDue') ? { nextServiceDue: dateOrNull(dto.nextServiceDue) } : {}),
      ...(has('installDate') ? { installDate: dateOrNull(dto.installDate) } : {}),
      ...(has('warrantyUntil') ? { warrantyUntil: dateOrNull(dto.warrantyUntil) } : {}),
      ...(has('replaceBy') ? { replaceBy: dateOrNull(dto.replaceBy) } : {}),
      ...(has('parts')
        ? {
            partsJson: dto
              .parts!.filter((p) => p.n.trim())
              .map((p) => ({ n: p.n.trim(), q: p.q })) as Prisma.InputJsonValue,
          }
        : {}),
      ...(has('mainPhotoId') ? { mainPhotoId: dto.mainPhotoId } : {}),
    };
  }

  async create(dto: CreateAssetDto, actorName: string) {
    if (!dto.name.trim()) throw new BadRequestException('Add an asset name');
    if (!dto.category.trim()) throw new BadRequestException('Choose an asset type');
    if (dto.photo) this.checkMedia(dto.photo);
    const assetTag = dto.assetTag?.trim() ? dto.assetTag.trim().toUpperCase() : (await this.nextTag()).assetTag;
    if (await this.repo.findByTag(assetTag)) throw new ConflictException(`Asset number ${assetTag} is already used`);
    const interval = dto.ppmIntervalDays ?? 182;
    const last = dateOrNull(dto.lastServiceAt);
    const next =
      dto.nextServiceDue !== undefined
        ? dateOrNull(dto.nextServiceDue)
        : new Date(+(last ?? new Date()) + interval * DAY);
    const { siteId, photo, ...rest } = dto;
    const created = await this.repo.create({
      ...(this.fields({ ...rest, assetTag: undefined, nextServiceDue: undefined }) as Prisma.SiteAssetCreateInput),
      site: { connect: { id: siteId } },
      assetTag,
      name: dto.name.trim(),
      category: dto.category.trim(),
      ppmIntervalDays: interval,
      nextServiceDue: next,
    });
    if (photo) {
      const p = await this.repo.addPhoto(created.id, { ...photo, mimeType: photo.mimeType ?? null }, actorName);
      await this.repo.update(created.id, { mainPhotoId: p.id });
    }
    return this.get(created.id);
  }

  async update(id: number, dto: UpdateAssetDto) {
    if (dto.name !== undefined && !dto.name.trim()) throw new BadRequestException('Add a name');
    if (dto.assetTag?.trim()) {
      const other = await this.repo.findByTag(dto.assetTag.trim());
      if (other && other.id !== id) throw new ConflictException(`Asset number ${dto.assetTag.trim()} is already used`);
    }
    await this.repo.update(id, this.fields(dto));
    return this.get(id);
  }

  async remove(id: number) {
    await this.repo.delete(id);
    return { ok: true };
  }

  async addPhotos(id: number, files: AssetMediaDto[], actorName: string) {
    if (!(await this.repo.findById(id))) throw new NotFoundException('Asset not found');
    files.forEach((f) => this.checkMedia(f));
    const out: PhotoLite[] = [];
    for (const f of files) out.push(await this.repo.addPhoto(id, { ...f, mimeType: f.mimeType ?? null }, actorName));
    return out;
  }

  async deletePhoto(id: number, docId: number) {
    const p = await this.repo.photo(id, docId);
    if (!p) throw new NotFoundException('Photo not found');
    await this.repo.deletePhoto(p.id);
    return { ok: true };
  }

  /* ---------- jobs from assets ---------- */

  private nextNo = async () => (await this.repo.getMaxJobNumber()) + 1;

  /**
   * One PPM job for a group of assets at one site in one category, awaiting the client's PO
   * (the prototype's ppmLogNow and autoPPM).
   */
  private async createPpmJob(group: PpmGroup, auto: boolean, actor: string) {
    const { site, cat, assets } = group;
    const freq = freqLabel(assets[0].ppmIntervalDays);
    const due = new Date(Math.min(...assets.map((a) => +a.nextServiceDue!)));
    const n = assets.length;
    const job = await this.repo.createJob({
      jobNumber: await this.nextNo(),
      type: 'SERVICE',
      name: `${freq} ${cat.toLowerCase()} service`,
      description: `${freq} ${cat.toLowerCase()} service, ${n} asset${n > 1 ? 's' : ''}. ${
        auto ? 'Logged automatically 14 days before the service is due.' : 'Logged early by the office.'
      }`,
      category: cat,
      client: { connect: { id: site.clientId } },
      site: { connect: { id: site.id } },
      status: 'NEW',
      priority: 7,
      clientPriority: 'PPM',
      awaitingPo: true,
      autoLogged: auto,
      targetAt: due,
      jobAssets: { create: assets.map((a) => ({ assetId: a.id })) },
      activities: {
        create: {
          actorName: actor,
          kind: 'edit',
          message: auto
            ? `PPM job logged automatically, ${n} asset${n > 1 ? 's' : ''} due ${dmy(due)}. Awaiting the client's PO`
            : `PPM job logged early from asset ${assets[0].assetTag}, ${n} asset${n > 1 ? 's' : ''} due ${dmy(due)}. It will not auto-log. Awaiting the client's PO`,
        },
      },
    });
    return { jobNumber: job.jobNumber, assets: n };
  }

  /** Log the asset's PPM job now, with any assets of its kind at the site due within 14 days of it. */
  async logPpmJob(id: number, actorName: string) {
    const a = (await this.repo.findSimple([id]))[0];
    if (!a) throw new NotFoundException('Asset not found');
    if (!a.nextServiceDue) throw new BadRequestException('Set the next service date first');
    const jobs = await this.repo.openJobs([a.siteId]);
    const cover = this.coverOf(a, jobs);
    if (cover) throw new BadRequestException(`Job ${cover.jobNumber} already covers this asset`);
    const cat = catOfType(a.category);
    const near = await this.repo.findWithNextService({ siteId: a.siteId });
    const assets = near.filter(
      (x) =>
        x.id === a.id ||
        (catOfType(x.category) === cat &&
          Math.abs(+x.nextServiceDue! - +a.nextServiceDue!) <= PPM_LEAD_DAYS * DAY &&
          !jobs.some((j) => j.jobAssets.some((ja) => ja.assetId === x.id))),
    );
    return this.createPpmJob({ site: a.site, cat, assets }, false, actorName);
  }

  /** Log PPM jobs for every asset due within 14 days that no open job covers, one per site and category. */
  async autoLogPpm() {
    const now = Date.now();
    const due = await this.repo.findWithNextService({
      nextServiceDue: { gte: new Date(now), lte: new Date(now + PPM_LEAD_DAYS * DAY) },
    });
    if (!due.length) return [];
    const jobs = await this.repo.openJobs([...new Set(due.map((a) => a.siteId))]);
    const groups = new Map<string, PpmGroup>();
    for (const a of due) {
      if (this.coverOf(a, jobs)) continue;
      const cat = catOfType(a.category);
      const k = `${a.siteId}|${cat}`;
      const g = groups.get(k) ?? { site: a.site, cat, assets: [] };
      g.assets.push(a);
      groups.set(k, g);
    }
    const made: { jobNumber: number; assets: number }[] = [];
    for (const g of groups.values()) made.push(await this.createPpmJob(g, true, 'System'));
    if (made.length) this.log.log(`Auto-logged ${made.length} PPM job(s): ${made.map((m) => m.jobNumber).join(', ')}`);
    return made;
  }

  /** One new job per site for the selected assets (the prototype's jobFromAssets across sites). */
  async createJobs(assetIds: number[], actorName: string) {
    const assets = await this.repo.findSimple([...new Set(assetIds)]);
    if (!assets.length) throw new BadRequestException('Select at least one asset');
    const bySite = new Map<number, typeof assets>();
    assets.forEach((a) => bySite.set(a.siteId, [...(bySite.get(a.siteId) ?? []), a]));
    const made: { jobNumber: number; siteId: number; assets: number }[] = [];
    for (const list of bySite.values()) {
      const site = list[0].site;
      const cats = [...new Set(list.map((a) => catOfType(a.category)))];
      const job = await this.repo.createJob({
        jobNumber: await this.nextNo(),
        type: 'SERVICE',
        name: `${cats.join(' and ')} service`,
        description: `Service of ${list.length} asset${list.length > 1 ? 's' : ''}: ${list
          .map((a) => `${a.name} (${a.assetTag})`)
          .join(', ')}.`,
        category: cats.join(', '),
        client: { connect: { id: site.clientId } },
        site: { connect: { id: site.id } },
        status: 'NEW',
        jobAssets: { create: list.map((a) => ({ assetId: a.id })) },
        activities: {
          create: { actorName, kind: 'created', message: `Job created from ${list.length} asset${list.length > 1 ? 's' : ''}` },
        },
      });
      made.push({ jobNumber: job.jobNumber, siteId: site.id, assets: list.length });
    }
    return made;
  }
}

type PpmGroup = {
  site: SiteLite;
  cat: string;
  assets: { id: number; assetTag: string; ppmIntervalDays: number; nextServiceDue: Date | null }[];
};
