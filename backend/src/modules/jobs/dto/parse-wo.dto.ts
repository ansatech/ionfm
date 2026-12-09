import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, MaxLength, ValidateNested } from 'class-validator';

/** An uploaded works order: a PDF, a saved email (.eml) or a text file. */
export class ParseWoFileDto {
  @IsString()
  @MaxLength(255)
  name!: string;

  @IsOptional()
  @IsString()
  mimeType?: string;

  /** The file's bytes, base64 (a data URL is accepted too). */
  @IsString()
  dataBase64!: string;
}

/**
 * What to read: pasted text (`rawText`, as before), an email's parts, an uploaded file, or an email in
 * the Inbox. Any mix; they are read together.
 */
export class ParseWoDto {
  @IsOptional()
  @IsString()
  rawText?: string;

  @IsOptional()
  @IsString()
  subject?: string;

  @IsOptional()
  @IsString()
  from?: string;

  @IsOptional()
  @IsString()
  text?: string;

  @IsOptional()
  @IsString()
  date?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => ParseWoFileDto)
  file?: ParseWoFileDto;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  inboxMessageId?: number;
}
