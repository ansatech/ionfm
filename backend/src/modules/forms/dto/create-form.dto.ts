import { IsInt, IsOptional, IsString } from 'class-validator';

export class CreateFormDto {
  @IsString()
  formType!: string;

  @IsInt()
  siteId!: number;

  @IsOptional()
  @IsInt()
  jobId?: number;

  @IsOptional()
  @IsString()
  engineer?: string;

  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsString()
  expiresAt?: string;
}
