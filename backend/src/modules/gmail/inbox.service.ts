import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { htmlToText } from '../jobs/works-order/eml';
import { mentionedNumbers } from '../jobs/works-order/works-order-reader';
import { LinkInboxMessageDto, ReplyInboxMessageDto, UpdateInboxMessageDto } from './dto/inbox.dto';
import { GmailService } from './gmail.service';

const JOB_SUMMARY = {
  id: true,
  jobNumber: true,
  type: true,
  name: true,
  status: true,
  subStatus: true,
  quoteStatus: true,
  awaitingPo: true,
  orderRef: true,
  category: true,
  client: { select: { id: true, name: true } },
  site: { select: { id: true, name: true } },
} satisfies Prisma.JobSelect;

const dmy = (d: Date) =>
  d.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/London' });
const jobLabel = (j: { jobNumber: number; type: string }) => (j.type === 'QUOTE' ? `quote QU-${j.jobNumber}` : `job ${j.jobNumber}`);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** The shared ION inbox: every email from every connected mailbox, and what was done with it. */
@Injectable()
export class InboxService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gmail: GmailService,
  ) {}

  async list() {
    const rows = await this.prisma.inboxMessage.findMany({
      orderBy: { receivedAt: 'desc' },
      take: 300,
      include: {
        connection: { select: { gmailEmail: true } },
        attachments: { select: { id: true, filename: true, mimeType: true, size: true }, orderBy: { id: 'asc' } },
      },
    });
    // Linked jobs, and jobs or quotes each email mentions ("QU-1234", "job 1234").
    const mentions = new Map<number, number[]>();
    const numbers = new Set<number>();
    for (const r of rows) {
      const m = mentionedNumbers(`${r.subject}\n${r.bodyText ?? ''}`);
      const all = [...m.quotes, ...m.jobs];
      mentions.set(r.id, all);
      all.forEach((n) => numbers.add(n));
    }
    const ids = rows.map((r) => r.jobId).filter((x): x is number => x != null);
    const jobs = await this.prisma.job.findMany({
      where: { OR: [{ id: { in: ids } }, { jobNumber: { in: [...numbers] } }] },
      select: JOB_SUMMARY,
    });
    const byId = new Map(jobs.map((j) => [j.id, j]));
    const byNo = new Map(jobs.map((j) => [j.jobNumber, j]));
    return rows.map(({ bodyHtml, connection, gmailMessageId: _g, userId: _u, ...r }) => ({
      ...r,
      body: r.bodyText || (bodyHtml ? htmlToText(bodyHtml).replace(/\n\s*\n+/g, '\n\n').trim() : '') || r.snippet || '',
      mailbox: connection.gmailEmail,
      log: Array.isArray(r.log) ? (r.log as string[]) : [],
      job: r.jobId ? (byId.get(r.jobId) ?? null) : null,
      mentions: (mentions.get(r.id) ?? [])
        .map((n) => byNo.get(n))
        .filter((j): j is NonNullable<typeof j> => !!j && j.id !== r.jobId),
    }));
  }

  private async find(id: number) {
    const m = await this.prisma.inboxMessage.findUnique({ where: { id } });
    if (!m) throw new NotFoundException('Email not found');
    return m;
  }

  private logOf(m: { log: Prisma.JsonValue }, line: string) {
    return [...(Array.isArray(m.log) ? (m.log as string[]) : []), line];
  }

  async update(id: number, dto: UpdateInboxMessageDto) {
    await this.find(id);
    return this.prisma.inboxMessage.update({
      where: { id },
      data: {
        ...(dto.done !== undefined ? { done: dto.done, doneAt: dto.done ? new Date() : null } : {}),
        ...(dto.kind !== undefined ? { kind: dto.kind } : {}),
        ...(dto.isRead !== undefined ? { isRead: dto.isRead } : {}),
      },
      select: { id: true, done: true, kind: true, isRead: true },
    });
  }

  /** Links the email to a job or quote, logs it on the job and marks the email done. */
  async link(id: number, dto: LinkInboxMessageDto, actorName: string) {
    const m = await this.prisma.inboxMessage.findUnique({ where: { id }, include: { attachments: true } });
    if (!m) throw new NotFoundException('Email not found');
    const job = await this.prisma.job.findUnique({ where: { jobNumber: dto.jobNumber }, select: JOB_SUMMARY });
    if (!job) throw new NotFoundException('Job not found');
    const who = m.fromName || m.fromEmail;
    const line = dto.note || (dto.created ? `${cap(jobLabel(job))} created` : `Linked to ${jobLabel(job)}`);
    await this.prisma.$transaction(async (tx) => {
      await tx.inboxMessage.update({
        where: { id },
        data: { jobId: job.id, done: true, doneAt: new Date(), isRead: true, log: this.logOf(m, line) },
      });
      await tx.jobActivity.create({
        data: {
          jobId: job.id,
          actorName,
          kind: dto.created ? 'created' : 'mail',
          message: dto.created ? `Created from an email from ${who}: ${m.subject}` : `Email from ${who} linked: ${m.subject}`,
        },
      });
      if (dto.saveDocs) {
        const body = m.bodyText || (m.bodyHtml ? htmlToText(m.bodyHtml) : '');
        const mail = `From: ${who} <${m.fromEmail}>\nDate: ${m.receivedAt.toUTCString()}\nSubject: ${m.subject}\n\n${body}`;
        const safe = m.subject.replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 80) || 'Email';
        const docs = [
          {
            filename: `${safe}.txt`,
            mimeType: 'text/plain',
            dataUrl: `data:text/plain;base64,${Buffer.from(mail, 'utf8').toString('base64')}`,
          },
          ...m.attachments
            .filter((a) => a.data)
            .map((a) => ({
              filename: a.filename,
              mimeType: a.mimeType,
              dataUrl: `data:${a.mimeType};base64,${Buffer.from(a.data!).toString('base64')}`,
            })),
        ];
        await tx.jobAttachment.createMany({
          data: docs.map((d) => ({ ...d, jobId: job.id, kind: 'doc', uploadedBy: actorName })),
        });
      }
    });
    return { ok: true, job };
  }

  async reply(id: number, dto: ReplyInboxMessageDto, actorName: string) {
    const m = await this.find(id);
    const sent = await this.gmail.replyTo(id, dto);
    await this.prisma.inboxMessage.update({
      where: { id },
      data: { isRead: true, log: this.logOf(m, `Replied ${dmy(new Date())}`) },
    });
    if (m.jobId) {
      await this.prisma.jobActivity.create({
        data: { jobId: m.jobId, actorName, kind: 'mail', message: `Reply emailed to ${dto.to}: ${dto.subject}` },
      });
    }
    return sent;
  }
}
