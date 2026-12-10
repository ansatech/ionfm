import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsInt, IsOptional, IsString, Matches, MaxLength, Min, ValidateNested } from 'class-validator';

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
  @Min(0)
  travelMins?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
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
  @IsBoolean()
  locked?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  scheduleNote?: string | null;

  @IsOptional()
  @IsString()
  reportSentAt?: string | null;
}

const YMD = /^\d{4}-\d{2}-\d{2}$/;
const HM = /^([01]\d|2[0-3]):[0-5]\d$|^24:00$/;

/** Where one visit goes in a schedule move; omitted fields stay as they are. */
export class VisitMoveDto {
  @IsInt()
  id!: number;

  @IsOptional()
  @IsInt()
  engineerId?: number;

  @IsOptional()
  @Matches(YMD)
  date?: string;

  @IsOptional()
  @Matches(HM)
  startTime?: string;

  @IsOptional()
  @Matches(HM)
  endTime?: string;
}

/** POST /jobs/visits/move: several visits moved together, all or nothing. */
export class MoveVisitsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => VisitMoveDto)
  moves!: VisitMoveDto[];
}
