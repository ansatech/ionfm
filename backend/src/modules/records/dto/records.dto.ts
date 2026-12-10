import { Allow, IsBoolean, IsInt, IsOptional, IsString } from 'class-validator';
import { IsEmailOrBlank, IsPhone } from '../../../common/validation';

export class CreateRecordContactDto {
  @IsString()
  name!: string;

  @IsOptional()
  @IsString()
  role?: string;

  @IsOptional()
  @IsString()
  @IsEmailOrBlank()
  email?: string;

  @IsOptional()
  @IsString()
  @IsPhone()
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
  @IsEmailOrBlank()
  email?: string | null;

  @IsOptional()
  @IsString()
  @IsPhone()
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
