import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { GmailConnection, InboxMessage } from '@prisma/client';
import { SendEmailDto } from './dto/send-email.dto';
import { emailKind } from '../jobs/works-order/works-order-reader';
import { GmailRepository } from './gmail.repository';

const DEFAULT_REDIRECT_URI = 'https://ionfm.ansatech.uk/api/gmail/callback';
const GMAIL_SCOPES = [
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/userinfo.email',
].join(' ');

function parseFromHeader(raw: string): { fromName: string | null; fromEmail: string } {
  const m = raw.match(/^(.*?)\s*<([^>]+)>$/);
  if (m) {
    return {
      fromName: m[1].replace(/^"|"$/g, '').trim() || null,
      fromEmail: m[2].trim(),
    };
  }
  return { fromName: null, fromEmail: raw.trim() || 'unknown@unknown' };
}

function decodeBase64Url(data?: string): string {
  if (!data) return '';
  const norm = data.replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(norm, 'base64').toString('utf8');
}

function extractBodyText(payload: any): string {
  if (!payload) return '';
  if (payload.mimeType === 'text/plain' && payload.body?.data) {
    return decodeBase64Url(payload.body.data);
  }
  if (Array.isArray(payload.parts)) {
    for (const part of payload.parts) {
      const txt = extractBodyText(part);
      if (txt) return txt;
    }
  }
  if (payload.body?.data) {
    return decodeBase64Url(payload.body.data).replace(/<[^>]+>/g, ' ').trim();
  }
  return '';
}

function extractBodyHtml(payload: any): string {
  if (!payload) return '';
  if (payload.mimeType === 'text/html' && payload.body?.data) {
    return decodeBase64Url(payload.body.data);
  }
  if (Array.isArray(payload.parts)) {
    for (const part of payload.parts) {
      const html = extractBodyHtml(part);
      if (html) return html;
    }
  }
  return '';
}

type GmailPart = {
  filename?: string;
  mimeType?: string;
  body?: { attachmentId?: string; data?: string; size?: number };
  parts?: GmailPart[];
};

/** Every attached file in a Gmail message payload. */
function attachmentParts(payload: GmailPart | undefined, out: GmailPart[] = []): GmailPart[] {
  if (!payload) return out;
  if (payload.filename && (payload.body?.attachmentId || payload.body?.data)) out.push(payload);
  for (const p of payload.parts || []) attachmentParts(p, out);
  return out;
}

/** Files worth keeping a copy of, so the Inbox can read and preview them: PDFs and pictures up to 10 MB. */
const KEEP_FILE = (mime: string, name: string, size: number) =>
  size <= 10 * 1024 * 1024 && (/pdf|^image\//i.test(mime) || /\.(pdf|png|jpe?g|gif|webp)$/i.test(name));

@Injectable()
export class GmailService {
  private readonly logger = new Logger(GmailService.name);

  constructor(
    private readonly repo: GmailRepository,
    private readonly jwt: JwtService,
  ) {}

  private getOAuthEnv() {
    return {
      clientId: (process.env.GOOGLE_CLIENT_ID || '').trim(),
      clientSecret: (process.env.GOOGLE_CLIENT_SECRET || '').trim(),
      redirectUri: (process.env.GOOGLE_REDIRECT_URI || DEFAULT_REDIRECT_URI).trim(),
      pubsubTopic: (process.env.GOOGLE_PUBSUB_TOPIC || '').trim(),
      webhookToken: (process.env.GOOGLE_WEBHOOK_TOKEN || '').trim(),
    };
  }

  async getStatus(userId: number) {
    const env = this.getOAuthEnv();
    const [accounts, messageCount] = await Promise.all([
      this.repo.listConnections(userId),
      this.repo.countMessages(userId),
    ]);

    return {
      configured: Boolean(env.clientId && env.clientSecret),
      messageCount,
      accounts: accounts.map((a) => ({
        id: a.id,
        gmailEmail: a.gmailEmail,
        status: a.status,
        lastSyncedAt: a.lastSyncedAt,
        watchExpiresAt: a.watchExpiresAt,
        lastError: a.lastError,
        messageCount: a._count.messages,
      })),
    };
  }

  async getConnectUrl(userId: number) {
    const env = this.getOAuthEnv();
    if (!env.clientId || !env.clientSecret) {
      throw new BadRequestException(
        'Server GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are not configured in backend .env yet.',
      );
    }

    const state = await this.jwt.signAsync(
      { sub: userId, purpose: 'gmail_oauth' },
      { expiresIn: '10m' },
    );

    const params = new URLSearchParams({
      client_id: env.clientId,
      redirect_uri: env.redirectUri,
      response_type: 'code',
      scope: GMAIL_SCOPES,
      access_type: 'offline',
      prompt: 'consent select_account',
      state,
    });

    return { url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}` };
  }

  async handleCallback(code?: string, state?: string, oauthError?: string): Promise<string> {
    if (oauthError) {
      return `/inbox?gmail=error&reason=${encodeURIComponent(oauthError)}`;
    }
    if (!code || !state) {
      return '/inbox?gmail=error&reason=Missing+OAuth+code+or+state';
    }

    let userId: number;
    try {
      const decoded = await this.jwt.verifyAsync<{ sub: number; purpose?: string }>(state);
      if (decoded.purpose !== 'gmail_oauth' || !decoded.sub) {
        return '/inbox?gmail=error&reason=Invalid+OAuth+state';
      }
      userId = decoded.sub;
    } catch {
      return '/inbox?gmail=error&reason=Expired+OAuth+state';
    }

    const env = this.getOAuthEnv();
    if (!env.clientId || !env.clientSecret) {
      return '/inbox?gmail=error&reason=Server+OAuth+credentials+missing';
    }

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: env.clientId,
        client_secret: env.clientSecret,
        redirect_uri: env.redirectUri,
        grant_type: 'authorization_code',
      }),
    });

    const tokenData: any = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.access_token) {
      const reason = tokenData.error_description || tokenData.error || 'Token exchange failed';
      return `/inbox?gmail=error&reason=${encodeURIComponent(reason)}`;
    }

    const profileRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    const profile: any = await profileRes.json().catch(() => ({}));
    const gmailEmail = (profile.email || '').trim().toLowerCase();
    if (!gmailEmail) {
      return '/inbox?gmail=error&reason=Could+not+read+Gmail+email+address';
    }

    const existingList = await this.repo.listConnections(userId);
    const existing = existingList.find((c) => c.gmailEmail === gmailEmail);

    const conn = await this.repo.upsertConnection(userId, gmailEmail, {
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token || existing?.refreshToken || null,
      tokenExpiry: new Date(Date.now() + (Number(tokenData.expires_in) || 3600) * 1000),
      status: 'CONNECTED',
      lastError: null,
    });

    await this.syncConnection(conn).catch(() => {});
    if (env.pubsubTopic) {
      await this.startWatchForConnection(conn, env.pubsubTopic).catch(() => {});
    }

    return `/inbox?gmail=connected&email=${encodeURIComponent(gmailEmail)}`;
  }

  private async getValidAccessToken(conn: GmailConnection): Promise<string> {
    if (!conn.accessToken || conn.status !== 'CONNECTED') {
      throw new UnauthorizedException('Gmail account is not connected');
    }
    if (conn.tokenExpiry && conn.tokenExpiry.getTime() > Date.now() + 60_000) {
      return conn.accessToken;
    }
    if (!conn.refreshToken) {
      throw new UnauthorizedException('Gmail session expired; please reconnect');
    }

    const env = this.getOAuthEnv();
    if (!env.clientId || !env.clientSecret) {
      throw new BadRequestException('Server Gmail OAuth config missing');
    }

    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: env.clientId,
        client_secret: env.clientSecret,
        refresh_token: conn.refreshToken,
        grant_type: 'refresh_token',
      }),
    });
    const data: any = await res.json();
    if (!res.ok || !data.access_token) {
      await this.repo.updateConnectionById(conn.id, {
        status: 'ERROR',
        lastError: data.error_description || 'Failed to refresh Gmail token',
      });
      throw new UnauthorizedException('Gmail token refresh failed; please reconnect');
    }

    await this.repo.updateConnectionById(conn.id, {
      accessToken: data.access_token,
      tokenExpiry: new Date(Date.now() + (Number(data.expires_in) || 3600) * 1000),
      status: 'CONNECTED',
      lastError: null,
    });

    return data.access_token;
  }

  private async fetchAndUpsertMessage(
    conn: GmailConnection,
    token: string,
    gmailMessageId: string,
  ): Promise<InboxMessage | null> {
    const msgRes = await fetch(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages/${gmailMessageId}?format=full`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    if (!msgRes.ok) return null;
    const msg: any = await msgRes.json();
    const headers: { name: string; value: string }[] = msg.payload?.headers || [];
    const h = (name: string) =>
      headers.find((x) => x.name.toLowerCase() === name.toLowerCase())?.value || '';

    const { fromName, fromEmail } = parseFromHeader(h('From'));
    const subject = h('Subject') || '(No subject)';
    const dateStr = h('Date');
    const receivedAt = dateStr ? new Date(dateStr) : new Date(Number(msg.internalDate) || Date.now());
    const bodyText = extractBodyText(msg.payload) || msg.snippet || '';
    const bodyHtml = extractBodyHtml(msg.payload) || null;
    const isRead = !(msg.labelIds || []).includes('UNREAD');
    const files = attachmentParts(msg.payload);
    const existing = await this.repo.findMessageByGmailId(msg.id);
    const supplierEmails = existing ? [] : await this.repo.supplierEmails();

    const saved = await this.repo.upsertMessage({
      userId: conn.userId,
      connectionId: conn.id,
      gmailMessageId: msg.id,
      threadId: msg.threadId || null,
      fromName,
      fromEmail,
      subject,
      snippet: msg.snippet || null,
      bodyText: bodyText.slice(0, 15000),
      bodyHtml: bodyHtml ? bodyHtml.slice(0, 250000) : null,
      receivedAt: Number.isNaN(receivedAt.getTime()) ? new Date() : receivedAt,
      isRead,
      toEmail: h('To') || null,
      messageIdHeader: h('Message-ID') || h('Message-Id') || null,
      // Sorted once, when the email first arrives; the office can change it after.
      ...(existing
        ? {}
        : {
            kind: emailKind(
              subject,
              bodyText,
              files.map((f) => f.filename || ''),
              supplierEmails,
              fromEmail,
            ),
          }),
    });

    if (!existing && files.length) {
      for (const f of files) {
        const name = f.filename || 'attachment';
        const mime = f.mimeType || 'application/octet-stream';
        const size = Number(f.body?.size) || 0;
        let data: Buffer | null = null;
        if (KEEP_FILE(mime, name, size)) {
          data = f.body?.data
            ? Buffer.from(f.body.data, 'base64url')
            : await this.downloadAttachment(token, msg.id, f.body!.attachmentId!).catch(() => null);
        }
        await this.repo.createAttachment({
          messageId: saved.id,
          filename: name,
          mimeType: mime,
          size,
          gmailAttachmentId: f.body?.attachmentId ?? null,
          data,
        });
      }
    }
    return saved;
  }

  private async downloadAttachment(token: string, gmailMessageId: string, attachmentId: string): Promise<Buffer> {
    const res = await fetch(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages/${gmailMessageId}/attachments/${attachmentId}`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok || !data.data) throw new BadRequestException(data.error?.message || 'Could not download the attachment');
    return Buffer.from(String(data.data), 'base64url');
  }

  /**
   * A token for the shared Inbox. A Gmail sign-in problem comes back as 400 rather than 401, so the
   * web app doesn't take it for the user's own session running out.
   */
  private async inboxToken(conn: GmailConnection): Promise<string> {
    try {
      return await this.getValidAccessToken(conn);
    } catch (e) {
      if (e instanceof UnauthorizedException) {
        throw new BadRequestException(`${e.message}. Connect ${conn.gmailEmail} again from the Inbox.`);
      }
      throw e;
    }
  }

  /** An attachment's bytes, fetched from Gmail when the sync did not keep a copy. */
  async attachmentData(attachmentId: number): Promise<{ filename: string; mimeType: string; data: Buffer }> {
    const att = await this.repo.findAttachment(attachmentId);
    if (!att) throw new NotFoundException('Attachment not found');
    if (att.data) return { filename: att.filename, mimeType: att.mimeType, data: Buffer.from(att.data) };
    if (!att.gmailAttachmentId) throw new NotFoundException('The attachment has no content');
    const conn = await this.repo.findConnectionByIdAnyUser(att.message.connectionId);
    if (!conn) throw new NotFoundException('The mailbox this email came from is no longer connected');
    const token = await this.inboxToken(conn);
    const data = await this.downloadAttachment(token, att.message.gmailMessageId, att.gmailAttachmentId);
    await this.repo.saveAttachmentData(att.id, data);
    return { filename: att.filename, mimeType: att.mimeType, data };
  }

  /**
   * Replies from the mailbox the email came to, in the same Gmail thread. Returns the address it was
   * sent from.
   */
  async replyTo(messageId: number, dto: { to: string; subject: string; body: string }) {
    const m = await this.repo.findMessageWithConnection(messageId);
    if (!m) throw new NotFoundException('Email not found');
    const conn = m.connection;
    if (!conn || conn.status !== 'CONNECTED') throw new BadRequestException('Connect the mailbox again to reply');
    const token = await this.inboxToken(conn);
    const headers = [
      `To: ${dto.to}`,
      `Subject: ${dto.subject}`,
      ...(m.messageIdHeader ? [`In-Reply-To: ${m.messageIdHeader}`, `References: ${m.messageIdHeader}`] : []),
      'Content-Type: text/plain; charset="UTF-8"',
    ];
    const raw = Buffer.from([...headers, '', dto.body].join('\r\n')).toString('base64url');
    const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ raw, ...(m.threadId ? { threadId: m.threadId } : {}) }),
    });
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok) throw new BadRequestException(data.error?.message || 'Failed to send the reply');
    return { ok: true, id: data.id as string, from: conn.gmailEmail };
  }

  /** Checks every connected mailbox for new email (the shared Inbox's "Check for new email"). */
  async syncShared() {
    const accounts = await this.repo.listAllConnections();
    let synced = 0;
    const errors: string[] = [];
    for (const acc of accounts.filter((a) => a.status === 'CONNECTED')) {
      try {
        synced += await this.syncConnection(acc);
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Sync failed';
        errors.push(`${acc.gmailEmail}: ${msg}`);
        await this.repo.updateConnectionById(acc.id, { lastError: msg }).catch(() => {});
      }
    }
    return { synced, errors };
  }

  /** Every connected mailbox, for the shared Inbox. */
  async sharedStatus(userId: number) {
    const env = this.getOAuthEnv();
    const [accounts, messageCount] = await Promise.all([this.repo.listAllConnections(), this.repo.countAllMessages()]);
    return {
      configured: Boolean(env.clientId && env.clientSecret),
      messageCount,
      accounts: accounts.map((a) => ({
        id: a.id,
        gmailEmail: a.gmailEmail,
        status: a.status,
        lastSyncedAt: a.lastSyncedAt,
        lastError: a.lastError,
        messageCount: a._count.messages,
        connectedBy: a.user?.name ?? null,
        mine: a.userId === userId,
      })),
    };
  }

  private async startWatchForConnection(conn: GmailConnection, topicName: string) {
    const token = await this.getValidAccessToken(conn);
    const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/watch', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ topicName, labelIds: ['INBOX'] }),
    });
    const data: any = await res.json();
    if (!res.ok) {
      throw new BadRequestException(data.error?.message || 'Failed to register Gmail watch');
    }

    const watchExpiresAt = data.expiration ? new Date(Number(data.expiration)) : null;
    await this.repo.updateConnectionById(conn.id, {
      lastHistoryId: data.historyId ? String(data.historyId) : conn.lastHistoryId,
      watchExpiresAt,
      lastError: null,
    });
  }

  private async syncConnection(conn: GmailConnection) {
    const token = await this.getValidAccessToken(conn);
    const listRes = await fetch(
      'https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=30&labelIds=INBOX',
      { headers: { Authorization: `Bearer ${token}` } },
    );
    const listData: any = await listRes.json();
    if (!listRes.ok) {
      throw new BadRequestException(listData.error?.message || 'Failed to fetch Gmail messages');
    }

    const refs: { id: string }[] = listData.messages || [];
    let synced = 0;
    for (const ref of refs) {
      const saved = await this.fetchAndUpsertMessage(conn, token, ref.id);
      if (saved) synced++;
    }

    await this.repo.updateConnectionById(conn.id, {
      status: 'CONNECTED',
      lastSyncedAt: new Date(),
      lastError: null,
    });
    return synced;
  }

  async syncAll(userId: number) {
    const accounts = await this.repo.listConnections(userId);
    const active = accounts.filter((a) => a.status === 'CONNECTED');
    let synced = 0;
    for (const acc of active) {
      synced += await this.syncConnection(acc);
    }
    return { synced };
  }

  async syncAccount(userId: number, accountId: number) {
    const conn = await this.repo.findConnectionById(accountId, userId);
    if (!conn) throw new NotFoundException('Gmail account not found');
    const synced = await this.syncConnection(conn);
    return { synced };
  }

  async disconnectAccount(userId: number, accountId: number) {
    await this.repo.deleteConnection(accountId, userId);
    return { ok: true };
  }

  listMessages(userId: number, accountId?: string) {
    return this.repo.listMessages(userId, accountId ? Number(accountId) : undefined);
  }

  async sendEmail(userId: number, dto: SendEmailDto) {
    const conn = dto.accountId
      ? await this.repo.findConnectionById(dto.accountId, userId)
      : await this.repo.findFirstConnection(userId);

    if (!conn || conn.status !== 'CONNECTED') {
      throw new BadRequestException('Connect a Gmail account first');
    }
    const token = await this.getValidAccessToken(conn);

    const rawEmail = [
      `To: ${dto.to}`,
      `Subject: ${dto.subject}`,
      'Content-Type: text/plain; charset="UTF-8"',
      '',
      dto.body,
    ].join('\r\n');

    const encoded = Buffer.from(rawEmail)
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');

    const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ raw: encoded }),
    });
    const data: any = await res.json();
    if (!res.ok) {
      throw new BadRequestException(data.error?.message || 'Failed to send Gmail message');
    }
    return { ok: true, id: data.id, from: conn.gmailEmail };
  }

  private async onNewEmailReceived(conn: GmailConnection, msg: InboxMessage) {
    this.logger.log(
      `[Gmail Push Trigger] account=${conn.gmailEmail} msgId=${msg.gmailMessageId} from=${msg.fromEmail} subject="${msg.subject}"`,
    );
  }

  async handleWebhook(body: any, tokenQuery?: string) {
    const env = this.getOAuthEnv();
    if (env.webhookToken && tokenQuery !== env.webhookToken) {
      throw new UnauthorizedException('Invalid webhook token');
    }

    const rawData = body?.message?.data;
    if (!rawData) return { ok: true, processed: 0 };

    let payload: { emailAddress?: string; historyId?: string | number };
    try {
      payload = JSON.parse(Buffer.from(rawData, 'base64').toString('utf8'));
    } catch {
      return { ok: true, processed: 0 };
    }

    if (!payload.emailAddress) return { ok: true, processed: 0 };

    const conns = await this.repo.findConnectionsByGmailEmail(payload.emailAddress.toLowerCase());
    let processed = 0;

    for (const conn of conns) {
      const token = await this.getValidAccessToken(conn);
      const startHistoryId = conn.lastHistoryId;
      const newHistoryId = payload.historyId ? String(payload.historyId) : startHistoryId;

      if (!startHistoryId) {
        processed += await this.syncConnection(conn);
        if (newHistoryId) {
          await this.repo.updateConnectionById(conn.id, { lastHistoryId: newHistoryId });
        }
        continue;
      }

      const histRes = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/history?startHistoryId=${encodeURIComponent(startHistoryId)}&historyTypes=messageAdded`,
        { headers: { Authorization: `Bearer ${token}` } },
      );

      if (histRes.status === 404) {
        processed += await this.syncConnection(conn);
        await this.repo.updateConnectionById(conn.id, { lastHistoryId: newHistoryId });
        continue;
      }

      const histData: any = await histRes.json().catch(() => ({}));
      const addedIds = new Set<string>();
      for (const h of histData.history || []) {
        for (const ma of h.messagesAdded || []) {
          if (ma.message?.id) addedIds.add(ma.message.id);
        }
      }

      for (const id of addedIds) {
        const saved = await this.fetchAndUpsertMessage(conn, token, id);
        if (saved) {
          processed++;
          await this.onNewEmailReceived(conn, saved);
        }
      }

      await this.repo.updateConnectionById(conn.id, {
        lastHistoryId: histData.historyId ? String(histData.historyId) : newHistoryId,
        lastSyncedAt: new Date(),
      });
    }

    return { ok: true, processed };
  }
}
