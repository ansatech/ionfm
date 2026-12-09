import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { ParseWoDto } from '../dto/parse-wo.dto';
import { htmlToText, parseEml } from './eml';
import { pdfText } from './pdf-text';
import { readWorksOrder, type WoFields, type WoFound } from './works-order-reader';

/** The document that was read, for the New job page to show beside the form. */
export type WoDoc = {
  kind: 'pdf' | 'email' | 'text';
  name: string;
  subject?: string;
  from?: string;
  date?: string;
  text?: string;
  /** PDFs in it: an Inbox attachment id, or the bytes when they came out of an uploaded .eml. */
  pdfs: { name: string; inboxAttachmentId?: number; dataBase64?: string }[];
  inboxMessageId?: number;
};

const FREE_MAIL = /@(gmail|googlemail|hotmail|outlook|live|yahoo|icloud|me|aol|btinternet|sky|virginmedia|talktalk)\./i;
const norm = (s?: string | null) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '');
const normPc = (s?: string | null) => String(s ?? '').toUpperCase().replace(/\s+/g, '');
const domainOf = (e?: string | null) => (String(e ?? '').toLowerCase().split('@')[1] || '').trim();

function bytesOf(data: string) {
  return Buffer.from(data.replace(/^data:[^,]*,/, ''), 'base64');
}
const isPdf = (name: string, mime: string | undefined, b: Buffer) =>
  /\.pdf$/i.test(name) || /pdf/i.test(mime || '') || b.subarray(0, 5).toString('latin1') === '%PDF-';

@Injectable()
export class WorksOrderService {
  constructor(private readonly prisma: PrismaService) {}

  /** POST /jobs/parse-wo: read the document, then match its client, site and contact to records on file. */
  async read(dto: ParseWoDto) {
    let from = dto.from || '';
    let subject = dto.subject || '';
    let text = [dto.text, dto.rawText].filter(Boolean).join('\n');
    let date: string | undefined = dto.date;
    const pdfTexts: string[] = [];
    const warnings: string[] = [];
    let doc: WoDoc | null = text ? { kind: 'text', name: 'Pasted text', text, pdfs: [] } : null;

    const readPdf = (name: string, b: Buffer) => {
      try {
        const r = pdfText(b);
        if (r.encrypted) warnings.push(`${name} is password protected, so it could not be read.`);
        else if (!r.text.trim()) warnings.push(`${name} has no text in it (it may be a scan), so nothing was read from it.`);
        pdfTexts.push(r.text);
      } catch {
        warnings.push(`${name} could not be read.`);
      }
    };

    if (dto.inboxMessageId) {
      const m = await this.prisma.inboxMessage.findUnique({
        where: { id: dto.inboxMessageId },
        include: { attachments: { orderBy: { id: 'asc' } } },
      });
      if (!m) throw new NotFoundException('Email not found');
      from = m.fromName ? `${m.fromName} <${m.fromEmail}>` : m.fromEmail;
      subject = m.subject;
      text = m.bodyText || (m.bodyHtml ? htmlToText(m.bodyHtml) : '') || m.snippet || '';
      date = m.receivedAt.toISOString();
      const pdfs = m.attachments.filter((a) => isPdf(a.filename, a.mimeType, Buffer.from(a.data ?? [])));
      for (const a of pdfs) if (a.data) readPdf(a.filename, Buffer.from(a.data));
      doc = {
        kind: 'email',
        name: m.subject,
        subject: m.subject,
        from,
        date,
        text,
        pdfs: pdfs.map((a) => ({ name: a.filename, inboxAttachmentId: a.id })),
        inboxMessageId: m.id,
      };
    } else if (dto.file) {
      const b = bytesOf(dto.file.dataBase64);
      if (!b.length) throw new BadRequestException('The file is empty');
      const name = dto.file.name;
      if (isPdf(name, dto.file.mimeType, b)) {
        readPdf(name, b);
        doc = { kind: 'pdf', name, pdfs: [{ name }] };
      } else if (/\.eml$/i.test(name) || /rfc822/i.test(dto.file.mimeType || '')) {
        const e = parseEml(b);
        from = e.from;
        subject = e.subject;
        text = e.text;
        date = e.date;
        e.pdfs.forEach((p) => readPdf(p.name, p.bytes));
        doc = {
          kind: 'email',
          name,
          subject: e.subject,
          from: e.from,
          date: e.date,
          text: e.text,
          pdfs: e.pdfs.map((p) => ({ name: p.name, dataBase64: p.bytes.toString('base64') })),
        };
      } else if (/^text\//i.test(dto.file.mimeType || '') || /\.(txt|text)$/i.test(name)) {
        text = b.toString('utf8');
        doc = { kind: 'text', name, text, pdfs: [] };
      } else {
        throw new BadRequestException('Upload a PDF, a saved email (.eml) or a text file');
      }
    }

    const pdf = pdfTexts.join('\n');
    const r = readWorksOrder({ from, subject, text, pdfText: pdf, date });
    const match = await this.match(r.fields, from, `${subject}\n${text}\n${pdf}`);

    const f = r.fields;
    const target = f.arriveBy ?? f.responseBy ?? f.completeBy;
    return {
      source: r.source,
      fields: f,
      found: r.found.map((x) => ({ ...x, display: display(x) })),
      clientId: match.clientId,
      siteId: match.siteId,
      clientMatched: match.clientName,
      siteMatched: match.siteName,
      contactMatched: match.contactName,
      /** A site the order names that isn't on file yet. */
      newSite:
        match.clientId && !match.siteId && (f.siteName || f.address)
          ? { name: f.siteName || f.address || '', address: [f.address, f.town].filter(Boolean).join(', '), postcode: f.postcode || '', hours: f.hours || '' }
          : null,
      targetAt: target ?? null,
      doc,
      warnings,
      // The earlier response, kept for any caller that used it.
      matchedClientId: match.clientId,
      matchedSiteId: match.siteId,
      extractedPostcode: f.postcode ?? null,
      orderRef: f.orderRef ?? null,
      category: f.category ?? 'Electrical',
      type: f.type ?? 'CALL',
      priority: f.priority ?? 3,
      suggestedTitle: f.name ?? subject.slice(0, 90),
      cleanDescription: f.description ?? text,
    };
  }

  private async match(f: WoFields, from: string, all: string) {
    const clients = await this.prisma.client.findMany({
      select: {
        id: true,
        name: true,
        accountRef: true,
        invoiceEmail: true,
        sites: { select: { id: true, name: true, postcode: true, address: true, contactEmail: true } },
      },
    });
    const sender = ((/<([^>]+)>/.exec(from) || [])[1] || (/\S+@\S+/.exec(from) || [])[0] || '').toLowerCase().trim();
    const senderDomain = sender && !FREE_MAIL.test(sender) ? domainOf(sender) : '';
    const contacts = sender
      ? await this.prisma.recordContact.findMany({
          where: { entityType: 'client', email: { equals: sender, mode: 'insensitive' } },
          select: { entityId: true, name: true },
        })
      : [];

    let client: (typeof clients)[number] | undefined;
    const cn = norm(f.clientName);
    if (cn.length >= 3) {
      client =
        clients.find((c) => norm(c.name) === cn) ??
        clients.find((c) => {
          const n = norm(c.name);
          return n.length >= 4 && (n.includes(cn) || cn.includes(n));
        });
    }
    if (!client && contacts.length) client = clients.find((c) => c.id === contacts[0].entityId);
    if (!client && sender) client = clients.find((c) => c.sites.some((s) => (s.contactEmail || '').toLowerCase() === sender));
    if (!client && senderDomain) client = clients.find((c) => domainOf(c.invoiceEmail) === senderDomain);

    // Site: by postcode, then by name or first address line in the document.
    const pc = normPc(f.postcode);
    const lowAll = norm(all);
    const pool = client ? client.sites.map((s) => ({ s, c: client! })) : clients.flatMap((c) => c.sites.map((s) => ({ s, c })));
    let hit =
      (pc ? pool.find(({ s }) => normPc(s.postcode) === pc) : undefined) ??
      pool.find(({ s }) => norm(s.name).length >= 5 && (lowAll.includes(norm(s.name)) || norm(f.siteName) === norm(s.name))) ??
      pool.find(({ s }) => {
        const line1 = norm((s.address || '').split(',')[0]);
        return line1.length >= 6 && lowAll.includes(line1);
      });
    if (!client && !hit) {
      // A client named in the text, as the earlier parser did.
      const word = (w: string) => new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(all);
      client = clients.find(
        (c) => (c.name.trim().length >= 4 && word(c.name.trim())) || (!!c.accountRef && c.accountRef.length >= 3 && word(c.accountRef)),
      );
      if (client && pc) {
        const s = client.sites.find((x) => normPc(x.postcode) === pc);
        if (s) hit = { s, c: client };
      }
    }
    if (hit) client = hit.c;
    if (!hit && client && client.sites.length === 1) hit = { s: client.sites[0], c: client };

    const contact = client ? contacts.find((c) => c.entityId === client!.id) : undefined;
    return {
      clientId: client?.id ?? null,
      clientName: client?.name ?? null,
      siteId: hit?.s.id ?? null,
      siteName: hit?.s.name ?? null,
      contactName: contact?.name ?? null,
    };
  }
}

const TYPE_LABEL: Record<string, string> = { CALL: 'Call-out', SERVICE: 'PPM', PROJECT: 'Project', INSTALL: 'Installation' };
const PRI_LABEL: Record<number, string> = { 1: '2 Hour', 2: '4 Hour', 3: '24 Hour', 4: '3 Day', 5: '10 Day', 6: '30 Day', 7: 'Planned' };

/** The value as the "Filled from this document" list shows it (the prototype's fmtFound). */
function display(f: WoFound): string {
  const v = f.value;
  if (f.key === 'type') return TYPE_LABEL[String(v)] ?? String(v);
  if (f.key === 'priority') return PRI_LABEL[Number(v)] ?? String(v);
  if (f.key === 'responseBy' || f.key === 'arriveBy' || f.key === 'completeBy') {
    const d = new Date(String(v));
    return d.toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' });
  }
  if (f.key === 'spendLimit') return '£' + Number(v).toLocaleString('en-GB', { minimumFractionDigits: Number(v) % 1 ? 2 : 0 });
  if (v === true) return 'Yes';
  if (v && typeof v === 'object') {
    const c = v as { name?: string; email?: string };
    return [c.name, c.email].filter((x, i, a) => x && a.indexOf(x) === i).join(', ');
  }
  return String(v);
}
