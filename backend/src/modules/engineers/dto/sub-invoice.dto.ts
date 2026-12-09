import { IsIn, IsInt, IsNumber, IsOptional, IsString } from 'class-validator';

export const SUB_INVOICE_STATUSES = ['Logged', 'Approved', 'Paid'] as const;

export class CreateSubInvoiceDto {
  @IsString()
  invoiceNumber!: string;

  @IsOptional()
  @IsInt()
  jobNumber?: number;

  @IsOptional()
  @IsString()
  worksOrderNo?: string;

  @IsOptional()
  @IsNumber()
  worksOrderValue?: number;

  @IsNumber()
  amount!: number;

  /** YYYY-MM-DD. Today when left out. */
  @IsOptional()
  @IsString()
  issuedAt?: string;
}

export class UpdateSubInvoiceDto {
  @IsOptional()
  @IsIn(SUB_INVOICE_STATUSES as unknown as string[])
  status?: string;
}
