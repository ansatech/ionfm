import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';

/** The quote was emailed to the client. */
export class QuoteSentDto {
  /** Who it went to, for the activity log. */
  @IsString()
  @MaxLength(500)
  to!: string;
}

/** A sent quote was chased. */
export class QuoteChaseDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  to?: string;
}

/** The client accepted the quote. */
export class QuoteAcceptDto {
  /** The client's purchase order number, if it has come in. */
  @IsOptional()
  @IsString()
  @MaxLength(100)
  orderRef?: string;

  /** Make the job now. */
  @IsBoolean()
  createJob!: boolean;
}
