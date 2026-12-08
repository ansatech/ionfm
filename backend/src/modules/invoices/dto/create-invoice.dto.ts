import { Type } from 'class-transformer';
import { IsArray, IsBoolean, IsIn, IsInt, IsNumber, IsOptional, IsString, Min, ValidateNested } from 'class-validator';

export class InvoiceLineDto {
  @IsString()
  description!: string;

  @IsNumber()
  @Min(0.01)
  qty!: number;

  @IsNumber()
  @Min(0)
  unitPrice!: number;

  @IsOptional()
  @IsIn(['std', 'drc', 'zero'])
  vatCode?: string;
}

export class CreateInvoiceDto {
  @IsInt()
  clientId!: number;

  @IsOptional()
  @IsInt()
  jobId?: number;

  @IsOptional()
  @IsString()
  dueDate?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InvoiceLineDto)
  lines!: InvoiceLineDto[];
}

export class CreateFromJobDto {
  /** One line per group (labour, materials…) instead of one per cost line. */
  @IsOptional()
  @IsBoolean()
  summarise?: boolean;

  /** e.g. "30 days" or "30 days end of month"; defaults to the client's terms. */
  @IsOptional()
  @IsString()
  paymentTerms?: string;
}
