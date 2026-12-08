import { IsArray, IsBoolean, IsInt, IsNumber, IsOptional, IsString } from 'class-validator';

export class CreateCostLineDto {
  @IsOptional()
  @IsString()
  kind?: string;

  @IsString()
  description!: string;

  @IsOptional()
  @IsNumber()
  qty?: number;

  @IsOptional()
  @IsNumber()
  unitCost?: number;

  @IsOptional()
  @IsNumber()
  markupPct?: number;

  @IsOptional()
  @IsNumber()
  unitSell?: number;

  @IsOptional()
  @IsString()
  vatCode?: string;

  @IsOptional()
  @IsInt()
  stockItemId?: number;

  @IsOptional()
  @IsInt()
  engineerId?: number;

  @IsOptional()
  @IsBoolean()
  tbc?: boolean;

  @IsOptional()
  @IsBoolean()
  billable?: boolean;

  @IsOptional()
  @IsBoolean()
  deductStock?: boolean;
}

export class UpdateCostLineDto {
  @IsOptional()
  @IsString()
  kind?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsNumber()
  qty?: number;

  @IsOptional()
  @IsNumber()
  unitCost?: number;

  @IsOptional()
  @IsNumber()
  markupPct?: number;

  @IsOptional()
  @IsNumber()
  unitSell?: number;

  @IsOptional()
  @IsString()
  vatCode?: string;

  @IsOptional()
  @IsBoolean()
  tbc?: boolean;

  @IsOptional()
  @IsBoolean()
  billable?: boolean;
}

export class ReorderCostLinesDto {
  @IsArray()
  @IsInt({ each: true })
  lineIds!: number[];
}
