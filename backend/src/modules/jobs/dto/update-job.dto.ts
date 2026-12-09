import { JobStatus, JobType } from '@prisma/client';
import {
  Allow,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Max,
  Min,
} from 'class-validator';

export const QUOTE_STATUSES = ['draft', 'sent', 'accepted', 'declined', 'archived'] as const;

export class UpdateJobDto {
  @IsOptional()
  @IsEnum(JobType)
  type?: JobType;
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsString()
  orderRef?: string;

  /** Moving a job to another client also needs a siteId belonging to that client. */
  @IsOptional()
  @IsInt()
  clientId?: number;

  @IsOptional()
  @IsInt()
  siteId?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(7)
  priority?: number;

  @IsOptional()
  @IsEnum(JobStatus)
  status?: JobStatus;

  @IsOptional()
  @IsString()
  subStatus?: string | null;

  @IsOptional()
  @IsNumber()
  value?: number;

  @IsOptional()
  @IsString()
  targetAt?: string | null;

  @IsOptional()
  @IsString()
  scheduledAt?: string | null;

  @IsOptional()
  @IsBoolean()
  awaitingPo?: boolean;

  @IsOptional()
  @IsBoolean()
  ramsRequired?: boolean;

  @IsOptional()
  @IsBoolean()
  ramsSent?: boolean;

  @IsOptional()
  @IsString()
  poNumber?: string | null;

  @IsOptional()
  @IsString()
  invoiceNumber?: string | null;

  @IsOptional()
  @IsArray()
  @IsInt({ each: true })
  engineerIds?: number[];

  @IsOptional()
  @IsString()
  completionOutcome?: string | null;

  @IsOptional()
  @IsString()
  customerName?: string | null;

  @IsOptional()
  @IsString()
  engineerNotes?: string | null;

  @IsOptional()
  @IsBoolean()
  customerSigned?: boolean;

  @IsOptional()
  @IsBoolean()
  engineerSigned?: boolean;

  @IsOptional()
  @IsString()
  part6CertRef?: string | null;

  @IsOptional()
  @IsString()
  part6Notes?: string | null;

  @IsOptional()
  @IsString()
  officeNotesForEngineer?: string | null;

  @IsOptional()
  @IsBoolean()
  engineerNoteImportant?: boolean;

  @IsOptional()
  @IsString()
  internalNotes?: string | null;

  @IsOptional()
  @IsBoolean()
  returnVisit?: boolean;

  @IsOptional()
  @IsString()
  returnVisitDesc?: string | null;

  @IsOptional()
  @IsBoolean()
  extraWorks?: boolean;

  @IsOptional()
  @IsString()
  extraWorksDesc?: string | null;

  @IsOptional()
  @IsString()
  extraWorksBy?: string | null;

  @IsOptional()
  @Allow()
  extrasJson?: unknown;

  @IsOptional()
  @IsBoolean()
  noTarget?: boolean;

  @IsOptional()
  @IsBoolean()
  whatsappGroup?: boolean;

  @IsOptional()
  @IsString()
  reportStatus?: string;

  @IsOptional()
  @IsString()
  reportSentTo?: string | null;

  /** Quotes only. */
  @IsOptional()
  @IsIn(QUOTE_STATUSES)
  quoteStatus?: (typeof QUOTE_STATUSES)[number];

  @IsOptional()
  @IsEnum(JobType)
  quoteFor?: JobType;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  quoteLostReason?: string | null;
}
