import { JobStatus, JobType } from '@prisma/client';
import { IsArray, IsBoolean, IsEnum, IsInt, IsNumber, IsOptional, IsString, Max, Min } from 'class-validator';

export class CreateJobDto {
  @IsEnum(JobType)
  type!: JobType;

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
}
