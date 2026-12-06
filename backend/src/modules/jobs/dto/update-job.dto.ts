import { JobStatus } from '@prisma/client';
import { IsArray, IsBoolean, IsEnum, IsInt, IsNumber, IsOptional, IsString, Max, Min } from 'class-validator';

export class UpdateJobDto {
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
}
