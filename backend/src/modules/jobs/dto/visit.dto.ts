import { IsArray, IsBoolean, IsInt, IsOptional, IsString } from 'class-validator';

export class CreateVisitDto {
  @IsOptional()
  @IsInt()
  engineerId?: number;

  @IsOptional()
  @IsArray()
  @IsInt({ each: true })
  engineerIds?: number[];

  @IsString()
  date!: string;

  @IsOptional()
  @IsString()
  startTime?: string;

  @IsOptional()
  @IsString()
  endTime?: string;

  @IsOptional()
  @IsBoolean()
  isReturn?: boolean;
}

export class UpdateVisitDto {
  @IsOptional()
  @IsString()
  action?: 'start-travel' | 'arrive' | 'complete' | 'reopen';

  @IsOptional()
  @IsInt()
  engineerId?: number;

  @IsOptional()
  @IsString()
  date?: string;

  @IsOptional()
  @IsString()
  startTime?: string;

  @IsOptional()
  @IsString()
  endTime?: string;

  @IsOptional()
  @IsString()
  outcome?: string;

  @IsOptional()
  @IsBoolean()
  isReturn?: boolean;

  @IsOptional()
  @IsInt()
  travelMins?: number;

  @IsOptional()
  @IsInt()
  onSiteMins?: number;

  @IsOptional()
  @IsString()
  workCarriedOut?: string | null;

  @IsOptional()
  @IsString()
  officeOnlyNote?: string | null;

  @IsOptional()
  @IsString()
  partsNeeded?: string | null;

  @IsOptional()
  @IsString()
  customerName?: string | null;

  @IsOptional()
  @IsString()
  customerPosition?: string | null;

  @IsOptional()
  @IsString()
  customerSigUrl?: string | null;

  @IsOptional()
  @IsString()
  engineerSigUrl?: string | null;

  @IsOptional()
  @IsBoolean()
  reportReviewed?: boolean;

  @IsOptional()
  @IsString()
  reportSentAt?: string | null;
}
