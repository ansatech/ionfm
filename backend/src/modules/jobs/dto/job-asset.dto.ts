import { Allow, IsArray, IsInt, IsOptional, IsString } from 'class-validator';

export class SyncJobAssetsDto {
  @IsArray()
  @IsInt({ each: true })
  assetIds!: number[];
}

export class UpdateJobAssetDto {
  @IsOptional()
  @IsInt()
  assignedEngineerId?: number | null;

  @IsOptional()
  @IsString()
  engineerNote?: string | null;

  @IsOptional()
  @IsString()
  formStatus?: string;

  @IsOptional()
  @IsString()
  condition?: string | null;

  @IsOptional()
  @IsString()
  remedialNotes?: string | null;

  @IsOptional()
  @Allow()
  formDataJson?: unknown;

  @IsOptional()
  @IsString()
  certificateHtml?: string | null;

  @IsOptional()
  @IsString()
  completedBy?: string | null;

  @IsOptional()
  @IsString()
  completedAt?: string | null;
}
