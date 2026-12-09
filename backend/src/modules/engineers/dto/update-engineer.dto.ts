import { Allow, IsBoolean, IsInt, IsNumber, IsOptional, IsString } from 'class-validator';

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
  email?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsNumber()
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
  annualLeaveAllowance?: number;

  @IsOptional()
  @IsString()
  position?: string;

  @IsOptional()
  @IsNumber()
  costRate?: number;

  @IsOptional()
  @IsNumber()
  chargeRate?: number;

  @IsOptional()
  @IsNumber()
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
  emergencyPhone?: string;

  @IsOptional()
  @IsString()
  bankAccountName?: string;

  @IsOptional()
  @IsString()
  bankSortCode?: string;

  @IsOptional()
  @IsString()
  bankAccountNo?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsString()
  vatNumber?: string;

  @IsOptional()
  @IsString()
  companyNumber?: string;

  @IsOptional()
  @IsString()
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
  calloutRate?: number;

  @IsOptional()
  @IsNumber()
  contractedHours?: number;
}
