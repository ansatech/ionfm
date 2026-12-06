import { IsBoolean, IsInt, IsOptional, IsString, Min } from 'class-validator';

export class UpdateClientDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  accountRef?: string;

  @IsOptional()
  @IsString()
  invoiceEmail?: string;

  @IsOptional()
  @IsBoolean()
  cisApplicable?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  paymentTermsDays?: number;

  @IsOptional()
  @IsString()
  notes?: string;
}
