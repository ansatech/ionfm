import { Type } from 'class-transformer';
import { IsArray, IsBoolean, IsInt, IsNumber, IsOptional, IsString, Min, ValidateNested } from 'class-validator';

export class PoLineInputDto {
  @IsString()
  description!: string;

  @IsOptional()
  @IsString()
  code?: string;

  @IsInt()
  @Min(1)
  qty!: number;

  @IsNumber()
  @Min(0)
  unitCost!: number;

  /** Markup for the job's cost line; 20% when left out. */
  @IsOptional()
  @IsNumber()
  @Min(0)
  markupPct?: number;
}

export class RaisePoDto {
  @IsString()
  supplier!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  qty?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  unitPrice?: number;

  @IsOptional()
  @IsString()
  deliveryType?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsBoolean()
  fromApp?: boolean;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PoLineInputDto)
  lines?: PoLineInputDto[];
}
