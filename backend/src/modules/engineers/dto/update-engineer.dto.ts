import { Allow, IsBoolean, IsInt, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { IsEmailOrBlank, IsPhone, IsUkAccountNo, IsUkCompanyNo, IsUkSortCode, IsUkVatNo, IsWebsite } from '../../../common/validation';

export class UpdateEngineerDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  trade?: string;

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
  @IsNumber()
  @Min(0)
  hourlyRate?: number;

  @IsOptional()
  @IsString()
  vanReg?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsBoolean()
  isSubcontractor?: boolean;

  @IsOptional()
  @IsString()
  avatarColor?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  annualLeaveAllowance?: number;

  @IsOptional()
  @IsString()
  position?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  costRate?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  chargeRate?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  overtimeMultiplier?: number;

  @IsOptional()
  @IsString()
  vehicleModel?: string;

  @IsOptional()
  @IsString()
  motDue?: string;

  @IsOptional()
  @IsString()
  serviceDue?: string;

  @IsOptional()
  @IsString()
  taxDue?: string;

  @IsOptional()
  @IsString()
  insuranceDue?: string;

  @IsOptional()
  @IsString()
  fuelCard?: string;

  @IsOptional()
  @IsString()
  trackerRef?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  poLimit?: number;

  @IsOptional()
  @Allow()
  qualsJson?: unknown;

  @IsOptional()
  @Allow()
  kitJson?: unknown;

  @IsOptional()
  @Allow()
  permissionsJson?: unknown;


  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  dateOfBirth?: string;

  @IsOptional()
  @IsString()
  niNumber?: string;

  @IsOptional()
  @IsString()
  payrollNo?: string;

  @IsOptional()
  @IsString()
  startDate?: string;

  @IsOptional()
  @IsString()
  emergencyName?: string;

  @IsOptional()
  @IsString()
  emergencyRelation?: string;

  @IsOptional()
  @IsString()
  @IsPhone()
  emergencyPhone?: string;

  @IsOptional()
  @IsString()
  bankAccountName?: string;

  @IsOptional()
  @IsString()
  @IsUkSortCode()
  bankSortCode?: string;

  @IsOptional()
  @IsString()
  @IsUkAccountNo()
  bankAccountNo?: string;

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
  utr?: string;

  @IsOptional()
  @IsString()
  cisStatus?: string;

  @IsOptional()
  @IsString()
  paymentTerms?: string;

  @IsOptional()
  @IsString()
  insuranceCover?: string;

  @IsOptional()
  @IsString()
  rateNote?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  calloutRate?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  contractedHours?: number;
}
