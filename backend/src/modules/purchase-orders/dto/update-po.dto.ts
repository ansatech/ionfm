import { Type } from 'class-transformer';
import { IsArray, IsIn, IsInt, IsNumber, IsOptional, IsString, Min, ValidateNested } from 'class-validator';

export class UpdatePoDto {
  @IsOptional()
  @IsIn(['RAISED', 'APPROVED', 'ORDERED', 'PARTIAL', 'RECEIVED', 'IN_QUERY', 'INVOICED', 'CANCELLED'])
  status?: string;

  @IsOptional()
  @IsString()
  supplier?: string;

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
  @IsString()
  queryReason?: string;
}

export class ReceivePoLineDto {
  @IsInt()
  lineId!: number;

  @IsInt()
  @Min(0)
  receivedQty!: number;
}

export class ReceivePoDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ReceivePoLineDto)
  lines!: ReceivePoLineDto[];
}

export class CreateSupplierInvoiceDto {
  @IsOptional()
  @IsInt()
  poId?: number;

  @IsString()
  supplierName!: string;

  @IsOptional()
  @IsInt()
  jobId?: number;

  @IsString()
  invoiceNumber!: string;

  @IsNumber()
  @Min(0)
  netAmount!: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  vatAmount?: number;

  @IsOptional()
  @IsString()
  fileDataUrl?: string;
}

export class UpdateSupplierInvoiceDto {
  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsString()
  queryNote?: string | null;
}
