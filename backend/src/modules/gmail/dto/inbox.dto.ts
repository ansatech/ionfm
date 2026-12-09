import { IsBoolean, IsIn, IsInt, IsOptional, IsString, MinLength } from 'class-validator';

export const INBOX_KINDS = ['wo', 'qreq', 'qreply', 'po', 'sup', 'query'] as const;

export class UpdateInboxMessageDto {
  @IsOptional()
  @IsBoolean()
  done?: boolean;

  @IsOptional()
  @IsIn(INBOX_KINDS)
  kind?: string;

  @IsOptional()
  @IsBoolean()
  isRead?: boolean;
}

export class LinkInboxMessageDto {
  /** The job or quote number. */
  @IsInt()
  jobNumber!: number;

  /** The job or quote was created from this email (rather than an existing one linked). */
  @IsOptional()
  @IsBoolean()
  created?: boolean;

  /** Copy the email and its PDFs and pictures to the job's documents. */
  @IsOptional()
  @IsBoolean()
  saveDocs?: boolean;

  /** A line for the email's log instead of the default ("PO 77120 added to job 1234"). */
  @IsOptional()
  @IsString()
  note?: string;
}

export class ReplyInboxMessageDto {
  @IsString()
  @MinLength(3)
  to!: string;

  @IsString()
  @MinLength(1)
  subject!: string;

  @IsString()
  @MinLength(1)
  body!: string;
}
