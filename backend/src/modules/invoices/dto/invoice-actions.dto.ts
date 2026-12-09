import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { EmailDto } from '../../outbox/dto/email.dto';

/** The draft's layout, line order and terms (the prototype's invMode, invOrd and terms). */
export class DraftInvoiceDto {
  @IsOptional()
  @IsIn(['item', 'sum'])
  layout?: 'item' | 'sum';

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  lineOrder?: string[];

  @IsOptional()
  @IsString()
  @MinLength(1)
  paymentTerms?: string;
}

/** Send the draft by email: the invoice PDF and any documents ride in `email`. */
export class SendInvoiceDto {
  @ValidateNested()
  @Type(() => EmailDto)
  email!: EmailDto;

  @IsString()
  @MinLength(1)
  paymentTerms!: string;
}

/** Mark the draft as sent without emailing (a client portal, say). */
export class MarkSentDto {
  @IsOptional()
  @IsString()
  @MaxLength(300)
  how?: string;

  @IsString()
  @MinLength(1)
  paymentTerms!: string;

  /** The invoice PDF, kept with the job's documents. */
  @IsString()
  pdfDataUrl!: string;
}

/** An email about an invoice that is already sent: a copy, or a credit note. */
export class InvoiceEmailDto {
  @ValidateNested()
  @Type(() => EmailDto)
  email!: EmailDto;
}

export class PaymentDto {
  @IsNumber()
  @Min(0.01)
  amount!: number;

  @IsDateString()
  paidOn!: string;

  @IsIn(['Bank transfer', 'Card', 'Cheque', 'Cash'])
  method!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  reference?: string;
}

export class CreditLineDto {
  @IsString()
  @MinLength(1)
  d!: string;

  @IsNumber()
  @Min(0.01)
  amt!: number;

  @IsBoolean()
  full!: boolean;

  @IsOptional()
  @IsNumber()
  qty?: number | null;

  @IsOptional()
  @IsNumber()
  u?: number | null;

  @IsOptional()
  @IsBoolean()
  extra?: boolean;
}

export class RaiseCreditNoteDto {
  @IsString()
  @MinLength(1)
  @MaxLength(40)
  creditNumber!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreditLineDto)
  lines!: CreditLineDto[];

  @IsNumber()
  @Min(0)
  net!: number;

  @IsNumber()
  @Min(0)
  vat!: number;

  /** The credit note PDF, kept with the job's documents. */
  @IsString()
  pdfDataUrl!: string;
}

/** One payment reminder email covering one client's invoices. */
export class ChaseDto {
  @IsArray()
  @ArrayMinSize(1)
  @IsInt({ each: true })
  invoiceIds!: number[];

  @ValidateNested()
  @Type(() => EmailDto)
  email!: EmailDto;
}

export class StatementDto {
  @IsInt()
  clientId!: number;

  @ValidateNested()
  @Type(() => EmailDto)
  email!: EmailDto;
}
