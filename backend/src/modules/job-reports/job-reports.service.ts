import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuthUser } from '../../common/types/auth-user.type';
import { PrismaService } from '../../prisma/prisma.service';
import { OutboxService } from '../outbox/outbox.service';
import { ReportVisitDto, SaveReportDto } from './job-reports.dto';

/** How far back finished visits wait for a report (the prototype's 21 days). */
const DAYS_BACK = 21;
/** Visit outcomes that are not finished yet. */
const NOT_FINISHED = ['Booked', 'Travelling', 'On site'];

const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};
const mins = (a?: string | null, b?: string | null) => (a && b ? Math.max(0, toMin(b) - toMin(a)) : null);
/** "09:05" from "HH:MM" or an ISO time. */
const hhmm = (v: string | null) => {
  if (!v) return null;
  if (/^\d{1,2}:\d{2}$/.test(v)) return v.padStart(5, '0');
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
const ampm = (t: string | null) => {
  if (!t) return 'no time';
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')}${h < 12 ? 'am' : 'pm'}`;
};
const dmy = (date: string) => date.split('-').reverse().join('/');

@Injectable()
export class JobReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly outbox: OutboxService,
  ) {}

  /**
   * The prototype's repQueue: visits by our own engineers (not subcontractors) that are finished and
   * have something from the app, in the last 21 days, on jobs not yet invoiced or archived. One
   * report per job per day; it leaves the queue once it has been saved or sent.
   */
  async queue() {
    const since = ymd(new Date(Date.now() - DAYS_BACK * 86_400_000));
    const visits = await this.prisma.jobVisit.findMany({
      where: {
        date: { gte: since },
        outcome: { notIn: NOT_FINISHED },
        engineer: { isSubcontractor: false },
        job: { status: { notIn: ['INVOICED', 'ARCHIVED'] } },
      },
      select: {
        id: true,
        engineerId: true,
        date: true,
        startTime: true,
        outcome: true,
        arrivedAt: true,
        leftAt: true,
        workCarriedOut: true,
        reportReviewed: true,
        reportSentAt: true,
        engineer: { select: { id: true, code: true, name: true, avatarColor: true } },
        job: {
          select: {
            id: true,
            jobNumber: true,
            type: true,
            name: true,
            category: true,
            orderRef: true,
            status: true,
            subStatus: true,
            quoteStatus: true,
            client: { select: { id: true, name: true } },
            site: { select: { id: true, name: true, address: true, postcode: true } },
          },
        },
      },
      orderBy: [{ date: 'desc' }, { startTime: 'asc' }, { id: 'asc' }],
    });

    const groups = new Map<string, { key: string; date: string; job: (typeof visits)[number]['job']; visits: unknown[] }>();
    for (const v of visits) {
      const { job, ...visit } = v;
      if (job.type === 'QUOTE' && ['archived', 'declined'].includes(job.quoteStatus ?? '')) continue;
      if (!v.arrivedAt && !v.leftAt && !v.workCarriedOut?.trim()) continue;
      const key = `${job.jobNumber}|${v.date}`;
      const g = groups.get(key) ?? { key, date: v.date, job, visits: [] as (typeof visit)[] };
      g.visits.push(visit);
      groups.set(key, g);
    }
    const items = [...groups.values()].filter((g) =>
      (g.visits as { reportReviewed: boolean; reportSentAt: Date | null }[]).some((v) => !v.reportReviewed && !v.reportSentAt),
    );
    return { items };
  }

  async save(dto: SaveReportDto, user: AuthUser) {
    const job = await this.prisma.job.findUnique({
      where: { id: dto.jobId },
      include: { visits: { include: { engineer: { select: { name: true } } } } },
    });
    if (!job) throw new NotFoundException('Job not found');
    const byId = new Map(job.visits.map((v) => [v.id, v]));
    for (const v of dto.visits) {
      if (!byId.has(v.id)) throw new BadRequestException('That visit is not on this job');
    }
    const copy = dto.email ? (await this.outbox.send(user, dto.email, job.id)).copy : null;
    const name = dto.fileName.trim();
    // The job card is sent as the report itself, so the email's copy names it.
    if (copy && !copy.atts.includes(name)) copy.atts.unshift(name);

    return this.prisma.$transaction(async (tx) => {
      const log = (kind: string, message: string) =>
        tx.jobActivity.create({ data: { jobId: job.id, actorName: user.name, kind, message } });

      for (const r of dto.visits) {
        const v = byId.get(r.id)!;
        const data = this.visitChanges(v, r);
        if (data.timesChanged) {
          await log(
            'edit',
            `Times for ${v.engineer.name} on ${dmy(v.date)} changed on the job report: ${ampm(data.arrivedAt ?? hhmm(v.arrivedAt))} to ${ampm(data.leftAt ?? hhmm(v.leftAt))}`,
          );
        }
        const { timesChanged: _t, ...patch } = data;
        await tx.jobVisit.update({
          where: { id: v.id },
          data: {
            ...patch,
            ...(dto.master ? {} : { reportReviewed: true }),
            ...(copy && !dto.master ? { reportSentAt: new Date() } : {}),
          },
        });
      }

      // Saving again replaces the job card in the job's documents.
      const old = await tx.jobAttachment.findMany({
        where: { jobId: job.id, kind: 'jobcard', OR: [{ reportKey: dto.reportKey }, { filename: name }] },
        select: { id: true },
      });
      if (old.length) await tx.jobAttachment.deleteMany({ where: { id: { in: old.map((o) => o.id) } } });
      const att = await tx.jobAttachment.create({
        data: {
          jobId: job.id,
          kind: 'jobcard',
          filename: name,
          mimeType: 'application/pdf',
          dataUrl: dto.pdfDataUrl,
          uploadedBy: user.name,
          reportKey: dto.reportKey,
        },
      });
      await log(
        'edit',
        old.length ? `${name} updated. The new version replaced the old one in Documents` : `${name} saved to Documents`,
      );
      if (copy && dto.email) {
        await this.outbox.logToJob(
          job.id,
          user.name,
          `${dto.master ? 'Master job card' : 'Job report'} emailed to ${dto.email.to.join(', ')}`,
          copy,
          tx,
        );
      }
      return { ok: true, attachmentId: att.id, sent: !!copy };
    });
  }

  /** What the report changes on a visit, with travel and on-site minutes worked out again. */
  private visitChanges(
    v: { travelStartedAt: string | null; arrivedAt: string | null; leftAt: string | null; workCarriedOut: string | null; outcome: string },
    r: ReportVisitDto,
  ) {
    const out: Prisma.JobVisitUpdateInput & { timesChanged: boolean; arrivedAt?: string; leftAt?: string } = {
      timesChanged: false,
    };
    const was = { trav: hhmm(v.travelStartedAt), arr: hhmm(v.arrivedAt), left: hhmm(v.leftAt) };
    if (r.travelStartedAt && r.travelStartedAt !== was.trav) out.travelStartedAt = r.travelStartedAt;
    if (r.arrivedAt && r.arrivedAt !== was.arr) out.arrivedAt = r.arrivedAt;
    if (r.leftAt && r.leftAt !== was.left) out.leftAt = r.leftAt;
    if (out.travelStartedAt || out.arrivedAt || out.leftAt) {
      out.timesChanged = true;
      const trav = r.travelStartedAt || was.trav;
      const arr = r.arrivedAt || was.arr;
      const left = r.leftAt || was.left;
      const travel = mins(trav, arr);
      const onSite = mins(arr, left);
      if (travel !== null) out.travelMins = travel;
      if (onSite !== null) out.onSiteMins = onSite;
    }
    if (r.workCarriedOut !== undefined && r.workCarriedOut !== (v.workCarriedOut ?? '')) {
      out.workCarriedOut = r.workCarriedOut;
    }
    return out;
  }
}
