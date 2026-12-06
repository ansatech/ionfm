import { JobStatus } from '@prisma/client';
import { IsArray, IsEnum, IsInt, IsOptional, IsString } from 'class-validator';

export class BulkStatusDto {
  @IsArray()
  @IsInt({ each: true })
  jobIds!: number[];

  @IsEnum(JobStatus)
  status!: JobStatus;

  @IsOptional()
  @IsString()
  subStatus?: string | null;
}
