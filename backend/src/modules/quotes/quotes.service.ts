import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { CreateQuoteDto } from './dto/create-quote.dto';
import { QuotesRepository } from './quotes.repository';

@Injectable()
export class QuotesService {
  constructor(private readonly repo: QuotesRepository) {}

  list(status?: string, q?: string) {
    return this.repo.findAll(status, q);
  }

  async create(dto: CreateQuoteDto, actorName: string) {
    const count = await this.repo.count();
    const quoteNumber = `QU-${100 + count + 1}`;
    const lines = (dto.lines || []).map((l) => ({
      description: l.description.trim(),
      qty: l.qty,
      unitPrice: l.unitPrice,
      total: l.qty * l.unitPrice,
    }));
    const total = lines.reduce((sum, l) => sum + l.total, 0);

    return this.repo.create({
      quoteNumber,
      title: dto.title.trim(),
      client: { connect: { id: dto.clientId } },
      site: { connect: { id: dto.siteId } },
      orderRef: dto.orderRef?.trim() || null,
      category: dto.category || 'Electrical',
      status: 'DRAFT',
      notes: dto.notes?.trim() || null,
      validUntil: dto.validUntil ? new Date(dto.validUntil) : null,
      total,
      createdBy: actorName,
      lines: { create: lines },
    });
  }

  async update(
    id: number,
    body: { status?: string; orderRef?: string; title?: string; notes?: string },
  ) {
    const existing = await this.repo.findById(id);
    if (!existing) throw new NotFoundException('Quote not found');
    const allowed = ['DRAFT', 'SENT', 'APPROVED', 'DECLINED', 'CONVERTED'];
    if (body.status && !allowed.includes(body.status)) {
      throw new BadRequestException('Invalid quote status');
    }
    return this.repo.update(id, {
      ...(body.status !== undefined ? { status: body.status } : {}),
      ...(body.orderRef !== undefined ? { orderRef: body.orderRef?.trim() || null } : {}),
      ...(body.title !== undefined ? { title: body.title.trim() } : {}),
      ...(body.notes !== undefined ? { notes: body.notes } : {}),
    });
  }

  async updateStatus(id: number, status: string) {
    return this.update(id, { status });
  }

  async convertToJob(id: number, actorName: string) {
    const quote = await this.repo.findById(id);
    if (!quote) throw new NotFoundException('Quote not found');
    if (quote.convertedJobId) {
      throw new BadRequestException('Quote already converted to a job');
    }

    const nextNo = (await this.repo.getMaxJobNumber()) + 1;
    const numericQuoteNo = Number(quote.quoteNumber.replace(/\D/g, '')) || null;
    const job = await this.repo.createJobFromQuote({
      jobNumber: nextNo,
      type: 'PROJECT',
      name: quote.title,
      description: quote.notes || `Converted from ${quote.quoteNumber}`,
      category: quote.category,
      client: { connect: { id: quote.clientId } },
      site: { connect: { id: quote.siteId } },
      status: 'NEW',
      value: quote.total,
      fromQuoteNo: numericQuoteNo,
      activities: {
        create: {
          actorName,
          kind: 'created',
          message: `Created from quote ${quote.quoteNumber} (£${quote.total.toFixed(2)})`,
        },
      },
    });

    const updatedQuote = await this.repo.update(quote.id, {
      status: 'CONVERTED',
      convertedJobId: job.id,
    });

    return { quote: updatedQuote, job };
  }
}
