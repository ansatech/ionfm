import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuthUser } from '../../common/types/auth-user.type';
import { CreateAbsenceDto } from './dto/create-absence.dto';
import { CreateEngineerDto } from './dto/create-engineer.dto';
import { CreateSubInvoiceDto, UpdateSubInvoiceDto } from './dto/sub-invoice.dto';
import { UpdateEngineerDto } from './dto/update-engineer.dto';
import { EngineersRepository } from './engineers.repository';

/** Payroll, bank, personal and rate fields: directors and office only (the prototype's payroll card). */
const PRIVATE_FIELDS = [
  'address',
  'dateOfBirth',
  'niNumber',
  'payrollNo',
  'emergencyName',
  'emergencyRelation',
  'emergencyPhone',
  'bankAccountName',
  'bankSortCode',
  'bankAccountNo',
  'notes',
  'hourlyRate',
  'costRate',
  'chargeRate',
  'calloutRate',
  'overtimeMultiplier',
] as const;

const COLOURS = ['#4E7A1C', '#4F7CA3', '#B5672A', '#7A62C2', '#2F8F6B', '#A07A1E'];

/** The prototype's string hash (rcH), used to pick a colour for a new record. */
function hash(s: string) {
  let h = 7;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

const isOffice = (user?: AuthUser) => user?.role === 'DIRECTOR' || user?.role === 'OFFICE';

function strip<T extends Record<string, unknown>>(row: T, user?: AuthUser): T {
  if (isOffice(user)) return row;
  const out: Record<string, unknown> = { ...row };
  for (const k of PRIVATE_FIELDS) delete out[k];
  return out as T;
}

/** Blank text clears a field. */
function clean<T extends object>(dto: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(dto)) {
    if (v === undefined) continue;
    out[k] = typeof v === 'string' ? (v.trim() === '' ? null : v.trim()) : v;
  }
  return out;
}

const ymd = /^\d{4}-\d{2}-\d{2}$/;

@Injectable()
export class EngineersService {
  constructor(private readonly repo: EngineersRepository) {}

  async list(subcontractors: string | undefined, user?: AuthUser) {
    const filter = subcontractors === 'true' ? true : subcontractors === 'false' ? false : undefined;
    const [rows, open, toApprove] = await Promise.all([
      this.repo.findAll(filter),
      this.repo.openJobCounts(),
      this.repo.invoicesToApprove(),
    ]);
    return rows.map((r) =>
      strip({ ...r, openJobs: open.get(r.id)?.size ?? 0, invoicesToApprove: toApprove.get(r.id) ?? 0 }, user),
    );
  }

  async get(id: number, user?: AuthUser) {
    const e = await this.repo.findById(id);
    if (!e) throw new NotFoundException('Engineer not found');
    const jobIds = [...new Set(e.subInvoices.map((i) => i.jobId).filter((x): x is number => x !== null))];
    const jobs = jobIds.length ? await this.repo.jobsByIds(jobIds) : [];
    const jobMap = new Map(jobs.map((j) => [j.id, j]));
    const open = await this.repo.openJobCounts();
    return strip(
      {
        ...e,
        openJobs: open.get(e.id)?.size ?? 0,
        invoicesToApprove: e.subInvoices.filter((i) => i.status === 'Logged').length,
        subInvoices: e.subInvoices.map((i) => ({ ...i, job: i.jobId ? (jobMap.get(i.jobId) ?? null) : null })),
      },
      user,
    );
  }

  /** Initials, made unique (the prototype's rcNewGo). */
  private async uniqueCode(name: string, wanted?: string) {
    let k =
      (wanted?.trim().toUpperCase() ||
        name
          .split(/\s+/)
          .map((w) => w[0] || '')
          .join('')
          .toUpperCase()
          .replace(/[^A-Z0-9]/g, '')
          .slice(0, 3)) || 'NEW';
    if (wanted && (await this.repo.findCode(k))) throw new ConflictException(`The code ${k} is already used`);
    let n = 0;
    const base = k.slice(0, 2);
    while (await this.repo.findCode(k)) {
      k = base + String.fromCharCode(65 + (n % 26)) + (n >= 26 ? String(Math.floor(n / 26)) : '');
      n++;
    }
    return k;
  }

  async create(dto: CreateEngineerDto) {
    const name = dto.name.trim();
    if (!name) throw new BadRequestException('A name is needed');
    const { qualsJson, kitJson, permissionsJson, code, ...rest } = dto;
    const data = clean(rest) as Prisma.EngineerCreateInput;
    return this.repo.create({
      ...data,
      name,
      code: await this.uniqueCode(name, code),
      avatarColor: dto.avatarColor || COLOURS[hash(name) % COLOURS.length],
      ...(qualsJson !== undefined ? { qualsJson: qualsJson as Prisma.InputJsonValue } : {}),
      ...(kitJson !== undefined ? { kitJson: kitJson as Prisma.InputJsonValue } : {}),
      ...(permissionsJson !== undefined ? { permissionsJson: permissionsJson as Prisma.InputJsonValue } : {}),
    });
  }

  async update(id: number, dto: UpdateEngineerDto) {
    const { qualsJson, kitJson, permissionsJson, ...rest } = dto;
    const data = clean(rest);
    if ('name' in data && !data.name) throw new BadRequestException('A name is needed');
    return this.repo.update(id, {
      ...(data as Prisma.EngineerUpdateInput),
      ...(qualsJson !== undefined ? { qualsJson: qualsJson as Prisma.InputJsonValue } : {}),
      ...(kitJson !== undefined ? { kitJson: kitJson as Prisma.InputJsonValue } : {}),
      ...(permissionsJson !== undefined ? { permissionsJson: permissionsJson as Prisma.InputJsonValue } : {}),
    });
  }

  /** Delete a record with no history. One with jobs or invoices is archived instead (isActive false). */
  async remove(id: number) {
    const e = await this.repo.findById(id);
    if (!e) throw new NotFoundException('Engineer not found');
    if (e._count.visits || e._count.assignments || e._count.subInvoices)
      throw new ConflictException('It has history, so archive it instead');
    await this.repo.delete(id);
    return { ok: true };
  }

  async addAbsence(id: number, dto: CreateAbsenceDto) {
    if (!ymd.test(dto.date)) throw new BadRequestException('date must be YYYY-MM-DD');
    const hm = /^([01]\d|2[0-3]):[0-5]\d$|^24:00$/;
    if (!dto.startTime !== !dto.endTime) throw new BadRequestException('Give both a start and an end time, or neither');
    if (dto.startTime && dto.endTime) {
      if (!hm.test(dto.startTime) || !hm.test(dto.endTime)) throw new BadRequestException('Times must be HH:MM');
      if (dto.endTime <= dto.startTime) throw new BadRequestException('The end time must be after the start time');
    }
    if (!(await this.repo.findById(id))) throw new NotFoundException('Engineer not found');
    return this.repo.createAbsence(id, dto);
  }

  removeAbsence(id: number, absenceId: number) {
    return this.repo.deleteAbsence(id, absenceId);
  }

  async addSubInvoice(id: number, dto: CreateSubInvoiceDto) {
    if (!(await this.repo.findById(id))) throw new NotFoundException('Subcontractor not found');
    const no = dto.invoiceNumber.trim();
    if (!no) throw new BadRequestException('An invoice number is needed');
    if (dto.issuedAt && !ymd.test(dto.issuedAt)) throw new BadRequestException('issuedAt must be YYYY-MM-DD');
    if (await this.repo.findSubInvoiceByNumber(id, no)) throw new ConflictException(`${no} is already logged`);
    let jobId: number | null = null;
    if (dto.jobNumber) {
      const j = await this.repo.jobByNumber(dto.jobNumber);
      if (!j) throw new BadRequestException(`There is no job ${dto.jobNumber}`);
      jobId = j.id;
    }
    return this.repo.createSubInvoice({
      engineerId: id,
      jobId,
      invoiceNumber: no,
      worksOrderNo: dto.worksOrderNo?.trim() || null,
      worksOrderValue: dto.worksOrderValue ?? 0,
      amount: dto.amount,
      ...(dto.issuedAt ? { issuedAt: new Date(dto.issuedAt + 'T12:00:00Z') } : {}),
    });
  }

  async updateSubInvoice(id: number, invId: number, dto: UpdateSubInvoiceDto) {
    const inv = await this.repo.findSubInvoice(id, invId);
    if (!inv) throw new NotFoundException('Invoice not found');
    return this.repo.updateSubInvoice(invId, { ...(dto.status ? { status: dto.status } : {}) });
  }
}
