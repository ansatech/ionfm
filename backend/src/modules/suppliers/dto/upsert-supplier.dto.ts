import { Allow, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { IsEmailOrBlank, IsPhone, IsUkCompanyNo, IsUkVatNo, IsWebsite } from '../../../common/validation';

export class UpsertSupplierDto {
  @IsString()
  name!: string;

  @IsOptional()
  @IsString()
  accountCode?: string;

  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsString()
  contactName?: string;

  @IsOptional()
  @IsString()
  @IsEmailOrBlank()
  email?: string;

  @IsOptional()
  @IsString()
  @IsPhone()
  phone?: string;

  @IsOptional()
  @IsString()
  @IsWebsite()
  website?: string;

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
  paymentTerms?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  creditLimit?: number;

  @IsOptional()
  @Allow()
  catalogueJson?: unknown;
}
