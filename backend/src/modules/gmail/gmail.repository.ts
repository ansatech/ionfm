import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class GmailRepository {
  constructor(private readonly prisma: PrismaService) {}

  listConnections(userId: number) {
    return this.prisma.gmailConnection.findMany({
      where: { userId },
      include: { _count: { select: { messages: true } } },
      orderBy: { createdAt: 'asc' },
    });
  }

  findConnectionById(id: number, userId: number) {
    return this.prisma.gmailConnection.findFirst({ where: { id, userId } });
  }

  findFirstConnection(userId: number) {
    return this.prisma.gmailConnection.findFirst({
      where: { userId, status: 'CONNECTED' },
      orderBy: { createdAt: 'asc' },
    });
  }

  findConnectionsByGmailEmail(gmailEmail: string) {
    return this.prisma.gmailConnection.findMany({
      where: { gmailEmail, status: 'CONNECTED' },
    });
  }

  upsertConnection(
    userId: number,
    gmailEmail: string,
    data: {
      accessToken?: string | null;
      refreshToken?: string | null;
      tokenExpiry?: Date | null;
      lastHistoryId?: string | null;
      watchExpiresAt?: Date | null;
      status: string;
      lastSyncedAt?: Date | null;
      lastError?: string | null;
    },
  ) {
    return this.prisma.gmailConnection.upsert({
      where: { userId_gmailEmail: { userId, gmailEmail } },
      update: data,
      create: { userId, gmailEmail, ...data },
    });
  }

  updateConnectionById(
    id: number,
    data: {
      accessToken?: string | null;
      refreshToken?: string | null;
      tokenExpiry?: Date | null;
      lastHistoryId?: string | null;
      watchExpiresAt?: Date | null;
      status?: string;
      lastSyncedAt?: Date | null;
      lastError?: string | null;
    },
  ) {
    return this.prisma.gmailConnection.update({ where: { id }, data });
  }

  deleteConnection(id: number, userId: number) {
    return this.prisma.gmailConnection.deleteMany({ where: { id, userId } });
  }

  countMessages(userId: number) {
    return this.prisma.inboxMessage.count({ where: { userId } });
  }

  listMessages(userId: number, connectionId?: number) {
    return this.prisma.inboxMessage.findMany({
      where: {
        userId,
        ...(connectionId ? { connectionId } : {}),
      },
      include: {
        connection: { select: { id: true, gmailEmail: true } },
      },
      orderBy: { receivedAt: 'desc' },
      take: 60,
    });
  }

  upsertMessage(data: {
    userId: number;
    connectionId: number;
    gmailMessageId: string;
    threadId?: string | null;
    fromName?: string | null;
    fromEmail: string;
    subject: string;
    snippet?: string | null;
    bodyText?: string | null;
    bodyHtml?: string | null;
    receivedAt: Date;
    isRead: boolean;
    toEmail?: string | null;
    messageIdHeader?: string | null;
    kind?: string;
  }) {
    const { gmailMessageId, ...rest } = data;
    return this.prisma.inboxMessage.upsert({
      where: { gmailMessageId },
      update: rest,
      create: data,
    });
  }

  findMessageByGmailId(gmailMessageId: string) {
    return this.prisma.inboxMessage.findUnique({ where: { gmailMessageId }, select: { id: true } });
  }

  findMessageWithConnection(id: number) {
    return this.prisma.inboxMessage.findUnique({ where: { id }, include: { connection: true } });
  }

  createAttachment(data: {
    messageId: number;
    filename: string;
    mimeType: string;
    size: number;
    gmailAttachmentId: string | null;
    data: Buffer | null;
  }) {
    return this.prisma.inboxAttachment.create({
      data: { ...data, data: data.data ? new Uint8Array(data.data) : null },
      select: { id: true },
    });
  }

  findAttachment(id: number) {
    return this.prisma.inboxAttachment.findUnique({
      where: { id },
      include: { message: { select: { connectionId: true, gmailMessageId: true } } },
    });
  }

  saveAttachmentData(id: number, data: Buffer) {
    return this.prisma.inboxAttachment.update({ where: { id }, data: { data: new Uint8Array(data), size: data.length } });
  }

  findConnectionByIdAnyUser(id: number) {
    return this.prisma.gmailConnection.findUnique({ where: { id } });
  }

  listAllConnections() {
    return this.prisma.gmailConnection.findMany({
      include: { _count: { select: { messages: true } }, user: { select: { name: true } } },
      orderBy: { createdAt: 'asc' },
    });
  }

  countAllMessages() {
    return this.prisma.inboxMessage.count();
  }

  async supplierEmails(): Promise<string[]> {
    const rows = await this.prisma.supplier.findMany({ select: { email: true } });
    return rows.map((r) => r.email || '').filter(Boolean);
  }
}
