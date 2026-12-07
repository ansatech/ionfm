import { Allow, IsBoolean, IsInt, IsOptional, IsString } from 'class-validator';

export class CreateRecordContactDto {
  @IsString()
  name!: string;

  @IsOptional()
  @IsString()
  role?: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @Allow()
  functionsJson?: unknown;

  @IsOptional()
  @Allow()
  mainForJson?: unknown;
}

export class UpdateRecordContactDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  role?: string | null;

  @IsOptional()
  @IsString()
  email?: string | null;

  @IsOptional()
  @IsString()
  phone?: string | null;

  @IsOptional()
  @Allow()
  functionsJson?: unknown;

  @IsOptional()
  @Allow()
  mainForJson?: unknown;
}

export class CreateRecordDocumentDto {
  @IsString()
  name!: string;

  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsString()
  mimeType?: string;

  @IsOptional()
  @IsString()
  dataUrl?: string;

  @IsOptional()
  @IsString()
  expiresAt?: string;

  @IsOptional()
  @IsBoolean()
  visibleToEngineers?: boolean;
}

export class UpdateRecordDocumentDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsString()
  expiresAt?: string | null;

  @IsOptional()
  @IsBoolean()
  visibleToEngineers?: boolean;

  @IsOptional()
  @IsInt()
  entityId?: number;
}
