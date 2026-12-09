import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuthUser } from '../../common/types/auth-user.type';
import { PrismaService } from '../../prisma/prisma.service';
import { EmailDto } from './dto/email.dto';

/** What the job's activity keeps of an email (the prototype's logMail). */
export type MailCopy = { from: string; to: string; cc?: string; bcc?: string; subject: string; body: string; atts: string[] };

/**
 * Emails written in the app's compose window. Sending is switched off, as in the prototype:
 * the email is recorded, not delivered.
 */
@Injectable()
export class OutboxService {
  constructor(private readonly prisma: PrismaService) {}

  /** "Sends" the email: returns the copy to keep. Job documents are named from the given job. */
  async send(user: AuthUser, email: EmailDto, jobId?: number | null): Promise<{ copy: MailCopy }> {
    const atts = (email.attachments ?? []).map((a) => a.name);
    if (email.jobAttachmentIds?.length && jobId) {
      const docs = await this.prisma.jobAttachment.findMany({
        where: { jobId, id: { in: email.jobAttachmentIds } },
        select: { filename: true },
      });
      atts.push(...docs.map((d) => d.filename));
    }
    return {
      copy: {
        from: user.email,
        to: email.to.join(', '),
        ...(email.cc?.length ? { cc: email.cc.join(', ') } : {}),
        ...(email.bcc?.length ? { bcc: email.bcc.join(', ') } : {}),
        subject: email.subject,
        body: email.body.replace(/\r\n/g, '\n'),
        atts,
      },
    };
  }

  /** The email on the job's activity, which opens it (the prototype's logMail). */
  logToJob(jobId: number, actorName: string, message: string, copy: MailCopy, tx: Prisma.TransactionClient = this.prisma) {
    return tx.jobActivity.create({
      data: { jobId, actorName, kind: 'mail', message, mailJson: copy as unknown as Prisma.InputJsonValue },
    });
  }
}
