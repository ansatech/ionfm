import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuthUser } from '../../common/types/auth-user.type';
import { PrismaService } from '../../prisma/prisma.service';
import { EmailDto } from '../outbox/dto/email.dto';
import { OutboxService } from '../outbox/outbox.service';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import {
  ChaseDto,
  DraftInvoiceDto,
  MarkSentDto,
  PaymentDto,
  RaiseCreditNoteDto,
  SendInvoiceDto,
  StatementDto,
} from './dto/invoice-actions.dto';
import { JOB_STATUS_LABEL, buildInvoiceLines, dueFrom, gbp, totalsOf } from './invoice-lines';
import { INVOICE_PARTS, InvoicesRepository } from './invoices.repository';

const round2 = (n: number) => Number(n.toFixed(2));
const sum = (xs: number[]) => round2(xs.reduce((a, b) => a + b, 0));
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

/** What an invoice needs for its balance: total, payments and credit notes. */
type Money = { total: number; payments: { amount: number }[]; creditNotes: { amount: number }[] };
const paidOf = (i: Money) => sum(i.payments.map((p) => p.amount));
const creditedOf = (i: Money) => sum(i.creditNotes.map((c) => c.amount));
const balanceOf = (i: Money) => Math.max(0, round2(i.total - paidOf(i) - creditedOf(i)));

@Injectable()
export class InvoicesService {
  constructor(
    private readonly repo: InvoicesRepository,
    private readonly prisma: PrismaService,
    private readonly outbox: OutboxService,
  ) {}

  /** Every invoice; a draft's lines and totals follow the job's costs until it is sent. */
  async list() {
    const [all, jobsToInvoice] = await Promise.all([this.repo.findAll(), this.repo.countJobsToInvoice()]);
    const items = all.map(({ job, ...inv }) => {
      const { costLines, ...jobRest } = job ?? { costLines: [] };
      const out = { ...inv, job: job ? jobRest : null };
      if (inv.status !== 'DRAFT' || !job) return out;
      const lines = buildInvoiceLines(costLines, inv.layout, inv.lineOrder).map((l, i) => ({
        id: -(i + 1),
        invoiceId: inv.id,
        description: l.description,
        qty: l.qty,
        unitPrice: l.unitPrice,
        total: l.total,
        unit: l.unit,
        vatCode: l.vatCode,
      }));
      return { ...out, ...totalsOf(lines), lines };
    });
    return { items, summary: { totalCount: items.length, jobsToInvoice } };
  }

  async create(dto: CreateInvoiceDto, actorName: string) {
    const invoiceNumber = await this.repo.nextInvoiceNumber();
    const lines = (dto.lines || []).map((l) => ({
      description: l.description.trim(),
      qty: l.qty,
      unitPrice: l.unitPrice,
      total: round2(l.qty * l.unitPrice),
      vatCode: l.vatCode || 'std',
    }));
    return this.repo.create({
      invoiceNumber,
      client: { connect: { id: dto.clientId } },
      ...(dto.jobId ? { job: { connect: { id: dto.jobId } } } : {}),
      status: 'DRAFT',
      ...totalsOf(lines),
      dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
      notes: dto.notes?.trim() || null,
      createdBy: actorName,
      lines: { create: lines },
    });
  }

  /**
   * Create invoice on the costs (the prototype's data-invnew): starts the draft, or opens
   * the one already started.
   */
  async createFromJob(jobId: number, actorName: string) {
    const job = await this.repo.findJobForInvoicing(jobId);
    if (!job) throw new NotFoundException('Job not found');
    if (job.type === 'QUOTE') throw new BadRequestException('A quote is not invoiced');
    const open = await this.repo.findOpenInvoiceForJob(job.id);
    if (open) return open;

    const paymentTerms = `${job.client.paymentTermsDays || 30} days`;
    const lines = buildInvoiceLines(job.costLines, 'item', null);
    return this.repo.create({
      invoiceNumber: await this.repo.nextInvoiceNumber(),
      client: { connect: { id: job.clientId } },
      job: { connect: { id: job.id } },
      status: 'DRAFT',
      ...totalsOf(lines),
      paymentTerms,
      dueDate: dueFrom(new Date(), paymentTerms),
      createdBy: actorName,
      lines: { create: lines.map(({ key: _k, group: _g, ...l }) => l) },
    });
  }

  private async draftOf(id: number) {
    const inv = await this.repo.findById(id);
    if (!inv) throw new NotFoundException('Invoice not found');
    if (inv.status !== 'DRAFT') throw new BadRequestException(`Invoice ${inv.invoiceNumber} has been sent`);
    if (!inv.jobId) throw new BadRequestException(`Invoice ${inv.invoiceNumber} has no job`);
    return { ...inv, jobId: inv.jobId };
  }

  /** Itemised or summary, line order and terms on a draft. */
  async updateDraft(id: number, dto: DraftInvoiceDto, actorName: string) {
    const inv = await this.draftOf(id);
    const log: string[] = [];
    if (dto.layout && dto.layout !== inv.layout) {
      log.push(`Invoice set to ${dto.layout === 'sum' ? 'summary' : 'itemised'} lines`);
    }
    if (dto.lineOrder) log.push('Invoice lines reordered');
    const data: Prisma.InvoiceUpdateInput = {
      ...(dto.layout ? { layout: dto.layout } : {}),
      ...(dto.lineOrder ? { lineOrder: dto.lineOrder } : {}),
      ...(dto.paymentTerms
        ? { paymentTerms: dto.paymentTerms, dueDate: dueFrom(new Date(), dto.paymentTerms) }
        : {}),
    };
    return this.prisma.$transaction(async (tx) => {
      for (const message of log) {
        await tx.jobActivity.create({ data: { jobId: inv.jobId, actorName, kind: 'edit', message } });
      }
      return tx.invoice.update({ where: { id }, data, include: INVOICE_PARTS });
    });
  }

  /**
   * Fixes the draft's lines from the job's costs, marks it sent and moves the job to
   * Invoiced (the prototype's data-invsend and invMarkSent).
   */
  private async finalise(
    tx: Prisma.TransactionClient,
    inv: Awaited<ReturnType<InvoicesService['draftOf']>>,
    o: { terms: string; sentTo: string[]; actorName: string; pdf: { name: string; dataUrl: string } | null},
  ) {
    const job = await tx.job.findUnique({
      where: { id: inv.jobId },
      include: { costLines: { orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] } },
    });
    if (!job) throw new NotFoundException('Job not found');
    const lines = buildInvoiceLines(job.costLines, inv.layout, inv.lineOrder);
    if (!lines.length) throw new BadRequestException('There are no billable costs to invoice');
    const now = new Date();
    const totals = totalsOf(lines);
    await tx.invoiceLine.deleteMany({ where: { invoiceId: inv.id } });
    const updated = await tx.invoice.update({
      where: { id: inv.id },
      data: {
        status: 'SENT',
        sentAt: now,
        sentTo: o.sentTo,
        paymentTerms: o.terms,
        dueDate: dueFrom(now, o.terms),
        ...totals,
        lines: { create: lines.map(({ key: _k, group: _g, ...l }) => l) },
      },
      include: INVOICE_PARTS,
    });
    const old = job.subStatus || JOB_STATUS_LABEL[job.status] || job.status;
    await tx.job.update({
      where: { id: job.id },
      data: { status: 'INVOICED', subStatus: null, invoiceNumber: inv.invoiceNumber },
    });
    const act = (kind: string, message: string) =>
      tx.jobActivity.create({ data: { jobId: job.id, actorName: o.actorName, kind, message } });
    await act(
      'invoice',
      `Invoice ${inv.invoiceNumber} for ${gbp(totals.total)} raised, terms ${o.terms}`,
    );
    if (old !== 'Invoiced') await act('status', `Status changed from ${old} to Invoiced`);
    if (o.pdf) {
      await tx.jobAttachment.create({
        data: {
          jobId: job.id,
          kind: 'inv',
          filename: o.pdf.name,
          mimeType: 'application/pdf',
          dataUrl: o.pdf.dataUrl,
          uploadedBy: o.actorName,
        },
      });
    }
    return updated;
  }

  /** Emails the draft with its PDF and documents, then marks it sent. */
  async send(id: number, dto: SendInvoiceDto, user: AuthUser) {
    const inv = await this.draftOf(id);
    const pdfName = `Invoice ${inv.invoiceNumber}.pdf`;
    const pdf = dto.email.attachments?.find((a) => a.name === pdfName);
    if (!pdf) throw new BadRequestException(`${pdfName} is missing`);
    // Check it can be finalised before the email goes.
    const job = await this.repo.findJobForInvoicing(inv.jobId);
    if (!job || !buildInvoiceLines(job.costLines, inv.layout, inv.lineOrder).length) {
      throw new BadRequestException('There are no billable costs to invoice');
    }
    const { copy } = await this.outbox.send(user, dto.email, inv.jobId);
    const e = dto.email;
    const docs = copy.atts.length;
    return this.prisma.$transaction(async (tx) => {
      await this.outbox.logToJob(
        inv.jobId,
        user.name,
        `Invoice ${inv.invoiceNumber} emailed to ${e.to.join(', ')}${e.cc?.length ? `, cc ${e.cc.join(', ')}` : ''}${e.bcc?.length ? `, bcc ${e.bcc.join(', ')}` : ''} with ${plural(docs, 'attachment')}`,
        copy,
        tx,
      );
      return this.finalise(tx, inv, {
        terms: dto.paymentTerms,
        sentTo: e.to,
        actorName: user.name,
        pdf: { name: pdfName, dataUrl: pdf.dataUrl },
      });
    });
  }

  /** Marked as sent without emailing, e.g. uploaded to a client portal. */
  async markSent(id: number, dto: MarkSentDto, actorName: string) {
    const inv = await this.draftOf(id);
    const how = dto.how?.trim();
    return this.prisma.$transaction(async (tx) => {
      await tx.jobActivity.create({
        data: {
          jobId: inv.jobId,
          actorName,
          kind: 'invoice',
          message: `Invoice ${inv.invoiceNumber} marked as sent without emailing${how ? `, ${how}` : ''}`,
        },
      });
      return this.finalise(tx, inv, {
        terms: dto.paymentTerms,
        sentTo: [],
        actorName,
        pdf: { name: `Invoice ${inv.invoiceNumber}.pdf`, dataUrl: dto.pdfDataUrl },
      });
    });
  }

  private async sentOf(id: number) {
    const inv = await this.repo.findById(id);
    if (!inv) throw new NotFoundException('Invoice not found');
    if (inv.status === 'DRAFT') throw new BadRequestException(`Invoice ${inv.invoiceNumber} hasn't been sent`);
    if (inv.status === 'VOID') throw new BadRequestException(`Invoice ${inv.invoiceNumber} is void`);
    return inv;
  }

  /** Paid in full, part paid or credited, from the payments and credit notes (the prototype's ivSettle). */
  private async settle(tx: Prisma.TransactionClient, id: number) {
    const inv = await tx.invoice.findUniqueOrThrow({ where: { id }, include: { payments: true, creditNotes: true } });
    const paid = paidOf(inv);
    const credited = creditedOf(inv);
    const settled = paid + credited >= inv.total - 0.005;
    return tx.invoice.update({
      where: { id },
      data: {
        paidAmount: paid,
        status: settled ? (credited >= inv.total - 0.005 ? 'CREDITED' : 'PAID') : paid > 0 ? 'PARTIAL' : 'SENT',
        paidAt: settled ? (inv.paidAt ?? new Date()) : null,
      },
      include: INVOICE_PARTS,
    });
  }

  private jobActivity(tx: Prisma.TransactionClient, jobId: number | null, actorName: string, message: string) {
    return jobId ? tx.jobActivity.create({ data: { jobId, actorName, kind: 'invoice', message } }) : null;
  }

  async addPayment(id: number, dto: PaymentDto, actorName: string) {
    const inv = await this.sentOf(id);
    const left = balanceOf(inv);
    if (dto.amount > left + 0.005) throw new BadRequestException(`That is more than the ${gbp(left)} left to pay`);
    const ref = dto.reference?.trim();
    return this.prisma.$transaction(async (tx) => {
      await tx.invoicePayment.create({
        data: {
          invoiceId: id,
          amount: round2(dto.amount),
          paidOn: new Date(dto.paidOn),
          method: dto.method,
          reference: ref || null,
          createdBy: actorName,
        },
      });
      const after = await this.settle(tx, id);
      const still = round2(left - dto.amount);
      await this.jobActivity(
        tx,
        inv.jobId,
        actorName,
        `${gbp(dto.amount)} received against ${inv.invoiceNumber} by ${dto.method.toLowerCase()}${ref ? `, ref ${ref}` : ''}${after.status === 'PAID' ? '. Paid in full' : `. ${gbp(still)} left to pay`}`,
      );
      return after;
    });
  }

  async removePayment(id: number, paymentId: number, actorName: string) {
    const inv = await this.sentOf(id);
    const p = inv.payments.find((x) => x.id === paymentId);
    if (!p) throw new NotFoundException('Payment not found');
    return this.prisma.$transaction(async (tx) => {
      await tx.invoicePayment.delete({ where: { id: paymentId } });
      await this.jobActivity(tx, inv.jobId, actorName, `Payment of ${gbp(p.amount)} against ${inv.invoiceNumber} removed`);
      return this.settle(tx, id);
    });
  }

  /** Mark as unpaid: every payment comes off (the prototype's ivPaid(j, true)). */
  async markUnpaid(id: number, actorName: string) {
    const inv = await this.sentOf(id);
    return this.prisma.$transaction(async (tx) => {
      await tx.invoicePayment.deleteMany({ where: { invoiceId: id } });
      await this.jobActivity(tx, inv.jobId, actorName, `Payments against ${inv.invoiceNumber} removed`);
      return this.settle(tx, id);
    });
  }

  listCreditNotes() {
    return this.repo.listCreditNotes();
  }

  /** The prototype's ivvCnBuild checks, then ivvCnRaise. */
  async raiseCreditNote(id: number, dto: RaiseCreditNoteDto, actorName: string) {
    const inv = await this.sentOf(id);
    const net = round2(dto.net);
    const vat = round2(dto.vat);
    const amount = round2(net + vat);
    if (!(amount > 0)) throw new BadRequestException('Tick a line or add a one-off item to credit');
    if (amount > inv.total - creditedOf(inv) + 0.005) {
      throw new BadRequestException('The credit is more than is left on the invoice');
    }
    if (Math.abs(sum(dto.lines.map((l) => l.amt)) - net) > 0.01) {
      throw new BadRequestException("The credit lines don't add up to the net credit");
    }
    const creditNumber = dto.creditNumber.trim();
    if (await this.prisma.creditNote.findUnique({ where: { creditNumber } })) {
      throw new ConflictException(`Credit note ${creditNumber} already exists`);
    }
    const full = amount >= inv.total - creditedOf(inv) - 0.005;
    const why = dto.reason?.trim() || '';
    return this.prisma.$transaction(async (tx) => {
      const cn = await tx.creditNote.create({
        data: {
          creditNumber,
          invoiceId: id,
          amount,
          net,
          vat,
          reason: why || null,
          linesJson: dto.lines as unknown as Prisma.InputJsonValue,
          createdBy: actorName,
        },
      });
      await this.settle(tx, id);
      if (inv.jobId) {
        await tx.jobActivity.create({
          data: {
            jobId: inv.jobId,
            actorName,
            kind: 'invoice',
            message: `Credit note ${creditNumber} for ${gbp(amount)} raised against ${inv.invoiceNumber} (${full ? 'full credit' : 'part credit'}): ${dto.lines.map((l) => `${l.d} ${gbp(l.amt)}`).join(', ')}. Reason: ${why}`,
          },
        });
        await tx.jobAttachment.create({
          data: {
            jobId: inv.jobId,
            kind: 'cn',
            filename: `Credit ${creditNumber}.pdf`,
            mimeType: 'application/pdf',
            dataUrl: dto.pdfDataUrl,
            uploadedBy: actorName,
          },
        });
      }
      return { creditNote: cn, full };
    });
  }

  /** Emails a credit note already raised. */
  async emailCreditNote(id: number, creditNoteId: number, email: EmailDto, user: AuthUser) {
    const inv = await this.sentOf(id);
    const cn = inv.creditNotes.find((c) => c.id === creditNoteId);
    if (!cn) throw new NotFoundException('Credit note not found');
    const { copy } = await this.outbox.send(user, email, inv.jobId);
    if (inv.jobId) {
      await this.outbox.logToJob(inv.jobId, user.name, `Credit note ${cn.creditNumber} emailed to ${email.to.join(', ')}`, copy);
    }
    return { ok: true };
  }

  /** Resend invoice: a copy to the client. */
  async resend(id: number, email: EmailDto, user: AuthUser) {
    const inv = await this.sentOf(id);
    const { copy } = await this.outbox.send(user, email, inv.jobId);
    if (inv.jobId) {
      await this.outbox.logToJob(inv.jobId, user.name, `Invoice ${inv.invoiceNumber} resent to ${email.to.join(', ')}`, copy);
    }
    return { ok: true };
  }

  /**
   * One payment reminder email for one client's unpaid invoices (the prototype's ivChase
   * and ivBulkChase). Each invoice is marked as chased and each job keeps a copy.
   */
  async chase(dto: ChaseDto, user: AuthUser) {
    const invs = await this.prisma.invoice.findMany({ where: { id: { in: dto.invoiceIds } } });
    if (invs.length !== new Set(dto.invoiceIds).size) throw new NotFoundException('Invoice not found');
    if (new Set(invs.map((i) => i.clientId)).size > 1) {
      throw new BadRequestException('One reminder covers one client');
    }
    const unpaid = invs.filter((i) => ['SENT', 'PARTIAL', 'OVERDUE'].includes(i.status));
    if (unpaid.length !== invs.length) {
      throw new BadRequestException('Drafts, paid and credited invoices are not chased');
    }
    const jobIds = [...new Set(invs.map((i) => i.jobId).filter((j): j is number => !!j))];
    const { copy } = await this.outbox.send(user, dto.email, jobIds.length === 1 ? jobIds[0] : null);
    const to = dto.email.to.join(', ');
    await this.prisma.$transaction(async (tx) => {
      await tx.invoice.updateMany({ where: { id: { in: dto.invoiceIds } }, data: { chasedAt: new Date() } });
      for (const i of invs) {
        if (i.jobId) await this.outbox.logToJob(i.jobId, user.name, `Payment reminder for ${i.invoiceNumber} emailed to ${to}`, copy, tx);
      }
    });
    return { chased: invs.length };
  }

  /** Statement of account to a client (the prototype's stmtSend). */
  async statement(dto: StatementDto, user: AuthUser) {
    const client = await this.prisma.client.findUnique({ where: { id: dto.clientId }, select: { id: true } });
    if (!client) throw new NotFoundException('Client not found');
    await this.outbox.send(user, dto.email, null);
    return { ok: true };
  }
}
