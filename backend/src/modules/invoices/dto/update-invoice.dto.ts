import { Allow, IsArray, IsInt, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class UpdateInvoiceDto {
  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  paidAmount?: number;

  @IsOptional()
  @IsString()
  dueDate?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsString()
  paymentTerms?: string;
}

export class CreateCreditNoteDto {
  @IsNumber()
  @Min(0.01)
  amount!: number;

  @IsOptional()
  @IsString()
  reason?: string;

  @IsOptional()
  @Allow()
  linesJson?: unknown;
}

export class BulkChaseDto {
  @IsArray()
  @IsInt({ each: true })
  invoiceIds!: number[];

  @IsOptional()
  @IsString()
  message?: string;
}

export class ChaseInvoiceDto {
  @IsOptional()
  @IsString()
  to?: string;
}
