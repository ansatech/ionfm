import { IsBoolean, IsInt, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { IsEmailOrBlank, IsPhone, IsUkCompanyNo, IsUkVatNo, IsWebsite } from '../../../common/validation';

export class UpdateClientDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  accountRef?: string;

  @IsOptional()
  @IsString()
  @IsEmailOrBlank()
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

  @IsOptional()
  @IsString()
  @IsUkVatNo()
  vatNumber?: string;

  @IsOptional()
  @IsString()
  @IsUkCompanyNo()
  companyNumber?: string;

  @IsOptional()
  @IsString()
  @IsWebsite()
  website?: string;

  @IsOptional()
  @IsString()
  @IsPhone()
  phone?: string;

  @IsOptional()
  @IsString()
  billingAddress?: string;

  @IsOptional()
  @IsString()
  vatTreatment?: string;

  @IsOptional()
  @IsString()
  poRule?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  calloutRate?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  hourlyRate?: number;
}
