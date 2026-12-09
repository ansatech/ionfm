import { JobStatus, JobType } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  Allow,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export class InitialVisitDto {
  @IsArray()
  @IsInt({ each: true })
  engineerIds!: number[];

  @IsString()
  date!: string;

  @IsOptional()
  @IsString()
  startTime?: string;

  @IsOptional()
  @IsString()
  endTime?: string;
}

export class CreateJobDto {
  @IsEnum(JobType)
  type!: JobType;

  /** Quotes only: the kind of job the work becomes once accepted. */
  @IsOptional()
  @IsEnum(JobType)
  quoteFor?: JobType;

  /** Quotes only: the job number the quote was raised from. */
  @IsOptional()
  @IsInt()
  fromJobNo?: number;

  @IsString()
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsString()
  category!: string;

  @IsInt()
  clientId!: number;

  @IsInt()
  siteId!: number;

  @IsOptional()
  @IsString()
  orderRef?: string;

  @IsInt()
  @Min(1)
  @Max(7)
  priority!: number;

  @IsOptional()
  @IsString()
  clientPriority?: string;

  @IsOptional()
  @IsEnum(JobStatus)
  status?: JobStatus;

  @IsOptional()
  @IsString()
  subStatus?: string;

  @IsOptional()
  @IsNumber()
  value?: number;

  @IsOptional()
  @IsString()
  targetAt?: string;

  @IsOptional()
  @IsString()
  scheduledAt?: string;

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
  @IsArray()
  @IsInt({ each: true })
  engineerIds?: number[];

  @IsOptional()
  @IsString()
  officeNotesForEngineer?: string;

  @IsOptional()
  @IsBoolean()
  engineerNoteImportant?: boolean;

  @IsOptional()
  @IsString()
  internalNotes?: string;

  @IsOptional()
  @IsBoolean()
  noTarget?: boolean;

  @IsOptional()
  @IsBoolean()
  autoLogged?: boolean;

  @IsOptional()
  @IsBoolean()
  whatsappGroup?: boolean;

  @IsOptional()
  @IsArray()
  @IsInt({ each: true })
  assetIds?: number[];

  @IsOptional()
  @ValidateNested()
  @Type(() => InitialVisitDto)
  initialVisit?: InitialVisitDto;

  @IsOptional()
  @Allow()
  extrasJson?: unknown;
}
