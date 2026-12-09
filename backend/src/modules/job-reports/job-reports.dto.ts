import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { EmailDto } from '../outbox/dto/email.dto';

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

/** A visit's times and notes as checked on the job report. Times are "HH:MM". */
export class ReportVisitDto {
  @IsInt()
  id!: number;

  @IsOptional()
  @Matches(HHMM, { message: 'Times are HH:MM' })
  travelStartedAt?: string;

  @IsOptional()
  @Matches(HHMM, { message: 'Times are HH:MM' })
  arrivedAt?: string;

  @IsOptional()
  @Matches(HHMM, { message: 'Times are HH:MM' })
  leftAt?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20000)
  workCarriedOut?: string;
}

/** Save a job report (the job card PDF) to the job, and email it if `email` is given. */
export class SaveReportDto {
  @IsInt()
  jobId!: number;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ReportVisitDto)
  visits!: ReportVisitDto[];

  /** e.g. "Job card 1201 09-12-26.pdf". */
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  fileName!: string;

  /** Which report this is (job number, day and, when split, visit), so saving again replaces it. */
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  reportKey!: string;

  @IsString()
  @Matches(/^data:application\/pdf;base64,/, { message: 'The job card must be a PDF' })
  pdfDataUrl!: string;

  /** A master job card covers every visit: it is kept and sent, but the visits stay in the queue. */
  @IsOptional()
  @IsBoolean()
  master?: boolean;

  @IsOptional()
  @ValidateNested()
  @Type(() => EmailDto)
  email?: EmailDto;
}
