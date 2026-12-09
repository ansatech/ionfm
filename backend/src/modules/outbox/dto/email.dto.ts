import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, IsEmail, IsInt, IsOptional, IsString, MinLength, ValidateNested } from 'class-validator';

export class EmailAttachmentDto {
  @IsString()
  @MinLength(1)
  name!: string;

  /** data:<mime>;base64,<bytes>: a PDF made in the browser, or a file the user attached. */
  @IsString()
  dataUrl!: string;
}

/** An email written in the app's compose window, sent from the user's Gmail. */
export class EmailDto {
  @IsArray()
  @ArrayMinSize(1, { message: 'Add an email address' })
  @IsEmail({}, { each: true, message: 'Check the email address' })
  to!: string[];

  @IsOptional()
  @IsArray()
  @IsEmail({}, { each: true, message: 'Check the email address' })
  cc?: string[];

  @IsOptional()
  @IsArray()
  @IsEmail({}, { each: true, message: 'Check the email address' })
  bcc?: string[];

  @IsString()
  @MinLength(1)
  subject!: string;

  @IsString()
  body!: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => EmailAttachmentDto)
  attachments?: EmailAttachmentDto[];

  /** The job's own documents to attach, by JobAttachment id. */
  @IsOptional()
  @IsArray()
  @IsInt({ each: true })
  jobAttachmentIds?: number[];
}
