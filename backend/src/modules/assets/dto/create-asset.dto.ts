import { IsInt, IsOptional, IsString, Min } from 'class-validator';

export class CreateAssetDto {
  @IsInt()
  siteId!: number;

  @IsString()
  assetTag!: string;

  @IsString()
  name!: string;

  @IsString()
  category!: string;

  @IsOptional()
  @IsString()
  manufacturer?: string;

  @IsOptional()
  @IsString()
  model?: string;

  @IsOptional()
  @IsString()
  serialNumber?: string;

  @IsOptional()
  @IsString()
  location?: string;

  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  ppmIntervalDays?: number;

  @IsOptional()
  @IsString()
  nextServiceDue?: string;
}
