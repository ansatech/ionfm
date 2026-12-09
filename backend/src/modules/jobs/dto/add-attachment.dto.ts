import { IsBoolean, IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class AddAttachmentDto {
  @IsOptional()
  @IsIn(['photo', 'customer_sig', 'engineer_sig', 'doc', 'sap'])
  kind?: string;

  @IsString()
  filename!: string;

  @IsOptional()
  @IsString()
  mimeType?: string;

  @IsString()
  dataUrl!: string;
}

/** Rename a job document, or show it to the engineer on the mobile app. */
export class UpdateAttachmentDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  filename?: string;

  @IsOptional()
  @IsBoolean()
  visibleToEngineer?: boolean;
}
