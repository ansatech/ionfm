import { IsIn, IsOptional, IsString } from 'class-validator';

export class AddAttachmentDto {
  @IsOptional()
  @IsIn(['photo', 'customer_sig', 'engineer_sig', 'doc'])
  kind?: string;

  @IsString()
  filename!: string;

  @IsOptional()
  @IsString()
  mimeType?: string;

  @IsString()
  dataUrl!: string;
}
